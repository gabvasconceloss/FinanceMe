import {
  collection,
  doc,
  onSnapshot,
  updateDoc,
  writeBatch,
  type DocumentData,
  type WriteBatch,
} from 'firebase/firestore'
import type { QueryClient } from '@tanstack/react-query'
import { auth, db } from '@/lib/firebase'
import { todayISO } from '@/domain/months'
import type { Account, Entry, NewEntry, Person, Series } from '@/domain/types'

/**
 * Estrutura no Firestore (tudo debaixo do usuário, protegido por firestore.rules):
 *   users/{uid}/entries/{id}
 *   users/{uid}/people/{id}
 *   users/{uid}/accounts/{id}
 *   users/{uid}/series/{id}
 */
export type CollectionName = 'entries' | 'people' | 'accounts' | 'series'

export const QK = {
  entries: ['entries'] as const,
  people: ['people'] as const,
  accounts: ['accounts'] as const,
  series: ['series'] as const,
}

function uid(): string {
  const u = auth.currentUser?.uid
  if (!u) throw new Error('Sessão expirada. Entre novamente.')
  return u
}

const col = (name: CollectionName) => collection(db, 'users', uid(), name)
const ref = (name: CollectionName, id: string) => doc(db, 'users', uid(), name, id)

const num = (v: unknown): number | null => (v == null ? null : Number(v))

export function normalizeEntry(id: string, d: DocumentData): Entry {
  return {
    id,
    type: d.type,
    month: d.month,
    description: d.description ?? '',
    person_id: d.person_id ?? null,
    account_id: d.account_id ?? null,
    amount: num(d.amount),
    status: d.status ?? 'pendente',
    settled_amount: num(d.settled_amount) ?? 0,
    settled_at: d.settled_at ?? null,
    due_date: d.due_date ?? null,
    series_id: d.series_id ?? null,
    installment_no: num(d.installment_no),
    installment_total: num(d.installment_total),
    notes: d.notes ?? null,
    sort_order: Number(d.sort_order ?? 0),
    created_at: d.created_at,
    updated_at: d.updated_at,
  }
}

const normalizers: Record<CollectionName, (id: string, d: DocumentData) => unknown> = {
  entries: normalizeEntry,
  people: (id, d): Person => ({
    id,
    name: d.name,
    color: d.color ?? '#5f7389',
    phone: d.phone ?? null,
    archived: !!d.archived,
    created_at: d.created_at,
    updated_at: d.updated_at,
  }),
  accounts: (id, d): Account => ({
    id,
    name: d.name,
    kind: d.kind ?? 'outro',
    due_day: num(d.due_day),
    color: d.color ?? '#5b5fd6',
    archived: !!d.archived,
    created_at: d.created_at,
    updated_at: d.updated_at,
  }),
  series: (id, d): Series => ({
    id,
    kind: d.kind,
    type: d.type,
    description: d.description ?? '',
    person_id: d.person_id ?? null,
    account_id: d.account_id ?? null,
    amount: num(d.amount),
    total_installments: num(d.total_installments),
    start_month: d.start_month,
    end_month: d.end_month ?? null,
    created_at: d.created_at,
    updated_at: d.updated_at,
  }),
}

const sorters: Record<CollectionName, (a: never, b: never) => number> = {
  entries: (a: Entry, b: Entry) => a.month.localeCompare(b.month) || a.sort_order - b.sort_order,
  people: (a: Person, b: Person) => a.name.localeCompare(b.name, 'pt-BR'),
  accounts: (a: Account, b: Account) => a.name.localeCompare(b.name, 'pt-BR'),
  series: (a: Series, b: Series) => a.start_month.localeCompare(b.start_month),
}

// ───────────── leitura em tempo real ─────────────
// Uma assinatura (onSnapshot) por coleção, viva enquanto o app estiver aberto.
// Ela alimenta o cache do TanStack Query; o primeiro snapshot resolve a consulta.

interface Sub {
  unsub: () => void
  ready: Promise<unknown[]>
  latest: unknown[] | null
}
const subs = new Map<CollectionName, Sub>()

export function liveCollection<T>(name: CollectionName, qc: QueryClient): Promise<T[]> {
  const existing = subs.get(name)
  if (existing) return (existing.latest ? Promise.resolve(existing.latest) : existing.ready) as Promise<T[]>
  let resolve!: (v: unknown[]) => void
  let reject!: (e: unknown) => void
  const ready = new Promise<unknown[]>((res, rej) => {
    resolve = res
    reject = rej
  })
  const sub: Sub = { unsub: () => {}, ready, latest: null }
  subs.set(name, sub)
  sub.unsub = onSnapshot(
    col(name),
    (snap) => {
      const rows = snap.docs.map((d) => normalizers[name](d.id, d.data())).sort(sorters[name] as (a: unknown, b: unknown) => number)
      sub.latest = rows
      qc.setQueryData([name], rows)
      resolve(rows)
    },
    (err) => {
      subs.delete(name)
      reject(err)
      void qc.invalidateQueries({ queryKey: [name] })
    },
  )
  return ready as Promise<T[]>
}

export function stopLiveCollections() {
  for (const s of subs.values()) s.unsub()
  subs.clear()
}

// ───────────── gravação ─────────────

const now = () => new Date().toISOString()

/** Remove id e campos que não devem ir para o documento */
function body<T extends { id?: string }>(row: T): Omit<T, 'id'> {
  const { id: _id, user_id: _u, ...rest } = row as T & { user_id?: string }
  return rest as Omit<T, 'id'>
}

/** Mesma regra que um trigger faria: concluído ⇒ settled = amount; pendente ⇒ zera */
export function normalizeStatus<T extends Partial<Entry>>(e: T): T {
  if (e.status === 'concluido') {
    return { ...e, settled_amount: e.amount ?? e.settled_amount ?? 0, settled_at: e.settled_at ?? todayISO() }
  }
  if (e.status === 'pendente') return { ...e, settled_amount: 0, settled_at: null }
  return e
}

/** Firestore aceita até 500 operações por lote */
async function inBatches<T>(items: T[], apply: (b: WriteBatch, item: T) => void) {
  const SIZE = 450
  for (let i = 0; i < items.length; i += SIZE) {
    const b = writeBatch(db)
    for (const it of items.slice(i, i + SIZE)) apply(b, it)
    await b.commit()
  }
}

export async function insertEntries(entries: (NewEntry & { id: string })[]): Promise<void> {
  const t = now()
  await inBatches(entries, (b, e) =>
    b.set(ref('entries', e.id), { ...normalizeStatus(body(e)), created_at: (e as Entry).created_at ?? t, updated_at: t }),
  )
}

export async function updateEntry(id: string, patch: Partial<Entry>): Promise<void> {
  const data = 'status' in patch ? normalizeStatus(patch) : patch
  await updateDoc(ref('entries', id), { ...body(data), updated_at: now() })
}

export async function deleteEntries(ids: string[]): Promise<void> {
  await inBatches(ids, (b, id) => b.delete(ref('entries', id)))
}

export async function upsertSeries(series: (Partial<Series> & { id?: string })[]): Promise<void> {
  const t = now()
  await inBatches(series, (b, s) => {
    const id = s.id ?? crypto.randomUUID()
    b.set(ref('series', id), { ...body(s), created_at: s.created_at ?? t, updated_at: t }, { merge: true })
  })
}

export async function deleteSeries(ids: string[]): Promise<void> {
  await inBatches(ids, (b, id) => b.delete(ref('series', id)))
}

export async function upsertPeople(people: (Partial<Person> & { id?: string })[]): Promise<Person[]> {
  const t = now()
  const out = people.map((p) => ({ ...p, id: p.id ?? crypto.randomUUID() }))
  await inBatches(out, (b, p) => b.set(ref('people', p.id), { ...body(p), created_at: p.created_at ?? t, updated_at: t }, { merge: true }))
  return out as Person[]
}

export async function upsertAccounts(accounts: (Partial<Account> & { id?: string })[]): Promise<Account[]> {
  const t = now()
  const out = accounts.map((a) => ({ ...a, id: a.id ?? crypto.randomUUID() }))
  await inBatches(out, (b, a) => b.set(ref('accounts', a.id), { ...body(a), created_at: a.created_at ?? t, updated_at: t }, { merge: true }))
  return out as Account[]
}

/** Sem chave estrangeira no Firestore: soltamos as referências antes de apagar */
export async function deletePeople(ids: string[], entries: Entry[], series: Series[]): Promise<void> {
  const set = new Set(ids)
  const t = now()
  await inBatches(
    entries.filter((e) => e.person_id && set.has(e.person_id)),
    (b, e) => b.update(ref('entries', e.id), { person_id: null, updated_at: t }),
  )
  await inBatches(
    series.filter((s) => s.person_id && set.has(s.person_id)),
    (b, s) => b.update(ref('series', s.id), { person_id: null, updated_at: t }),
  )
  await inBatches(ids, (b, id) => b.delete(ref('people', id)))
}

export async function deleteAccounts(ids: string[], entries: Entry[], series: Series[]): Promise<void> {
  const set = new Set(ids)
  const t = now()
  await inBatches(
    entries.filter((e) => e.account_id && set.has(e.account_id)),
    (b, e) => b.update(ref('entries', e.id), { account_id: null, updated_at: t }),
  )
  await inBatches(
    series.filter((s) => s.account_id && set.has(s.account_id)),
    (b, s) => b.update(ref('series', s.id), { account_id: null, updated_at: t }),
  )
  await inBatches(ids, (b, id) => b.delete(ref('accounts', id)))
}

/**
 * Restaura um backup: grava (ou sobrescreve) tudo com os mesmos ids.
 * Com `replace`, apaga antes o que existe hoje e não está no backup.
 */
export async function restoreBackup(
  data: { people: Person[]; accounts: Account[]; series: Series[]; entries: Entry[] },
  current: { people: Person[]; accounts: Account[]; series: Series[]; entries: Entry[] },
  replace: boolean,
  onProgress?: (msg: string) => void,
): Promise<{ written: number; removed: number }> {
  let removed = 0
  if (replace) {
    onProgress?.('Apagando o que não está no backup…')
    const drop = <T extends { id: string }>(now: T[], keep: T[]) => {
      const ids = new Set(keep.map((x) => x.id))
      return now.filter((x) => !ids.has(x.id)).map((x) => x.id)
    }
    const groups: [CollectionName, string[]][] = [
      ['entries', drop(current.entries, data.entries)],
      ['series', drop(current.series, data.series)],
      ['people', drop(current.people, data.people)],
      ['accounts', drop(current.accounts, data.accounts)],
    ]
    for (const [name, ids] of groups) {
      await inBatches(ids, (b, id) => b.delete(ref(name, id)))
      removed += ids.length
    }
  }
  onProgress?.('Gravando pessoas e contas…')
  await upsertPeople(data.people)
  await upsertAccounts(data.accounts)
  await upsertSeries(data.series)
  onProgress?.(`Gravando ${data.entries.length} lançamentos…`)
  await insertEntries(data.entries)
  return { written: data.people.length + data.accounts.length + data.series.length + data.entries.length, removed }
}
