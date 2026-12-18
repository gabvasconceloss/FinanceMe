import * as api from '@/data/api'
import { ACCOUNT_COLORS, nameKey, PERSON_COLORS, pickColor } from '@/domain/naming'
import type { Account, Entry, MonthKey, NewEntry, Person } from '@/domain/types'
import { namesIn, toDrafts } from './normalize'
import type { ImportMonth } from './types'

export interface ImportResult {
  months: number
  entries: number
  newPeople: number
  newAccounts: number
  replaced: number
}

/** Meses que já têm lançamentos (para perguntar se substitui) */
export function existingCounts(entries: Entry[]): Map<MonthKey, number> {
  const m = new Map<MonthKey, number>()
  for (const e of entries) m.set(e.month, (m.get(e.month) ?? 0) + 1)
  return m
}

/** Quantas pessoas/contas a importação vai criar */
export function newNames(months: ImportMonth[], people: Person[], accounts: Account[]) {
  const names = namesIn(months)
  const hp = new Set(people.map((p) => nameKey(p.name)))
  const ha = new Set(accounts.map((a) => nameKey(a.name)))
  return {
    people: names.people.filter((n) => !hp.has(nameKey(n))),
    accounts: names.accounts.filter((a) => !ha.has(nameKey(a.name))),
    totalPeople: names.people.length,
    totalAccounts: names.accounts.length,
  }
}

/**
 * Grava a importação: cria pessoas/contas que faltam, apaga os meses que serão
 * substituídos e insere os lançamentos. Meses que já existem e não estão em
 * `replace` são pulados (importação idempotente).
 */
export async function applyImport(
  months: ImportMonth[],
  replace: Set<MonthKey>,
  existing: { entries: Entry[]; people: Person[]; accounts: Account[] },
  onProgress?: (msg: string) => void,
): Promise<ImportResult> {
  const counts = existingCounts(existing.entries)
  const toWrite = months.filter((m) => !counts.has(m.month) || replace.has(m.month))

  // pessoas e contas
  onProgress?.('Criando pessoas e contas…')
  const fresh = newNames(toWrite, existing.people, existing.accounts)
  const newPeople = fresh.people.map((name, i) => ({
    id: crypto.randomUUID(),
    name,
    color: pickColor(PERSON_COLORS, existing.people.length + i),
    phone: null,
    archived: false,
  }))
  const newAccounts = fresh.accounts.map((a, i) => ({
    id: crypto.randomUUID(),
    name: a.name,
    kind: a.kind ?? 'outro',
    due_day: null,
    color: pickColor(ACCOUNT_COLORS, existing.accounts.length + i),
    archived: false,
  }))
  await api.upsertPeople(newPeople)
  await api.upsertAccounts(newAccounts)

  const personId = new Map([...existing.people, ...newPeople].map((p) => [nameKey(p.name), p.id]))
  const accountId = new Map([...existing.accounts, ...newAccounts].map((a) => [nameKey(a.name), a.id]))

  // substituir = apagar o que havia no mês
  const writeMonths = new Set(toWrite.map((m) => m.month))
  const toDelete = existing.entries.filter((e) => writeMonths.has(e.month)).map((e) => e.id)
  if (toDelete.length) {
    onProgress?.(`Removendo ${toDelete.length} lançamentos dos meses substituídos…`)
    await api.deleteEntries(toDelete)
  }

  const entries: (NewEntry & { id: string })[] = toDrafts(toWrite).map((d) => ({
    id: crypto.randomUUID(),
    type: d.type,
    month: d.month,
    description: d.description,
    person_id: d.personName ? (personId.get(nameKey(d.personName)) ?? null) : null,
    account_id: d.accountName ? (accountId.get(nameKey(d.accountName)) ?? null) : null,
    amount: d.amount,
    status: d.status,
    settled_amount: d.settled_amount,
    settled_at: d.settled_at,
    due_date: d.due_date,
    series_id: null,
    installment_no: d.installment_no,
    installment_total: d.installment_total,
    notes: null,
    sort_order: d.sort_order,
  }))
  onProgress?.(`Gravando ${entries.length} lançamentos…`)
  await api.insertEntries(entries)

  return {
    months: toWrite.length,
    entries: entries.length,
    newPeople: newPeople.length,
    newAccounts: newAccounts.length,
    replaced: toDelete.length,
  }
}
