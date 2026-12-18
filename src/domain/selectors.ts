import { compareEntries } from './entryOps'
import { stripInstallment } from './installments'
import { nameKey } from './naming'
import { remainingOf, summarize, type Totals } from './summary'
import type { Account, Entry, EntryType, MonthKey, Person } from './types'

export type StatusFilter = 'todos' | 'pendentes' | 'concluidos'

export function filterEntries(
  entries: Entry[],
  filter: StatusFilter,
  query: string,
  names: (e: Entry) => string = () => '',
): Entry[] {
  const q = nameKey(query)
  return entries.filter((e) => {
    if (filter === 'pendentes' && e.status === 'concluido') return false
    if (filter === 'concluidos' && e.status !== 'concluido') return false
    if (!q) return true
    const hay = nameKey(`${e.description} ${names(e)} ${e.notes ?? ''} ${e.amount ?? ''}`)
    return hay.includes(q)
  })
}

export interface EntryGroup {
  key: string
  label: string
  color: string
  personId: string | null
  accountId: string | null
  entries: Entry[]
  totals: Totals
  /** quanto falta no grupo (a receber ou a pagar) */
  open: number
}

const OTHER_COLOR = '#8a8f98'

/** A receber agrupado por pessoa; a pagar agrupado por conta. */
export function groupEntries(
  entries: Entry[],
  type: EntryType,
  people: Map<string, Person>,
  accounts: Map<string, Account>,
): EntryGroup[] {
  const groups = new Map<string, Entry[]>()
  for (const e of entries) {
    if (e.type !== type) continue
    const id = type === 'receita' ? e.person_id : e.account_id
    const key = id ?? '__none__'
    const list = groups.get(key)
    if (list) list.push(e)
    else groups.set(key, [e])
  }
  const out: EntryGroup[] = []
  for (const [key, list] of groups) {
    const none = key === '__none__'
    const person = type === 'receita' && !none ? people.get(key) : undefined
    const account = type === 'despesa' && !none ? accounts.get(key) : undefined
    const totals = summarize(list)
    out.push({
      key,
      label: person?.name ?? account?.name ?? (type === 'receita' ? 'Outras receitas' : 'Outras despesas'),
      color: person?.color ?? account?.color ?? OTHER_COLOR,
      personId: person?.id ?? null,
      accountId: account?.id ?? null,
      entries: [...list].sort(compareEntries),
      totals,
      open: type === 'receita' ? totals.aReceber : totals.aPagar,
    })
  }
  return out.sort((a, b) => {
    if ((a.key === '__none__') !== (b.key === '__none__')) return a.key === '__none__' ? 1 : -1
    const ta = type === 'receita' ? a.totals.receitaTotal : a.totals.despesaTotal
    const tb = type === 'receita' ? b.totals.receitaTotal : b.totals.despesaTotal
    return tb - ta || a.label.localeCompare(b.label, 'pt-BR')
  })
}

/** Ids mais usados (para os chips do lançamento rápido) */
export function mostUsed(entries: Entry[], field: 'person_id' | 'account_id', limit = 8): string[] {
  const count = new Map<string, number>()
  for (const e of entries) {
    const id = e[field]
    if (id) count.set(id, (count.get(id) ?? 0) + 1)
  }
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id)
}

/** Descrições já usadas (mais recentes primeiro), opcionalmente filtradas por pessoa/conta */
export function descriptionSuggestions(
  entries: Entry[],
  opts: { type?: EntryType; personId?: string | null; accountId?: string | null; limit?: number } = {},
): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const sorted = [...entries].sort((a, b) => b.month.localeCompare(a.month))
  for (const e of sorted) {
    if (opts.type && e.type !== opts.type) continue
    if (opts.personId && e.person_id !== opts.personId) continue
    if (opts.accountId && e.account_id !== opts.accountId) continue
    const base = stripInstallment(e.description)
    const k = nameKey(base)
    if (!base || seen.has(k)) continue
    seen.add(k)
    out.push(base)
    if (out.length >= (opts.limit ?? 30)) break
  }
  return out
}

export interface PersonBalance {
  person: Person
  /** pendente em todos os meses */
  owes: number
  /** nº de itens pendentes */
  openCount: number
  /** recebido no ano */
  paidThisYear: number
  /** recebido em todos os tempos */
  paidTotal: number
  lastMonth: MonthKey | null
}

export function personBalances(entries: Entry[], people: Person[], year: number): PersonBalance[] {
  const yearPrefix = `${year}-`
  const map = new Map<string, PersonBalance>(
    people.map((p) => [p.id, { person: p, owes: 0, openCount: 0, paidThisYear: 0, paidTotal: 0, lastMonth: null }]),
  )
  for (const e of entries) {
    if (e.type !== 'receita' || !e.person_id) continue
    const b = map.get(e.person_id)
    if (!b) continue
    const rem = remainingOf(e)
    if (e.status !== 'concluido') {
      b.owes = Math.round((b.owes + rem) * 100) / 100
      b.openCount++
    }
    const settled = e.status === 'pendente' ? 0 : e.settled_amount
    b.paidTotal = Math.round((b.paidTotal + settled) * 100) / 100
    if (e.month.startsWith(yearPrefix)) b.paidThisYear = Math.round((b.paidThisYear + settled) * 100) / 100
    if (!b.lastMonth || e.month > b.lastMonth) b.lastMonth = e.month
  }
  return [...map.values()].sort((a, b) => b.owes - a.owes || a.person.name.localeCompare(b.person.name, 'pt-BR'))
}

export interface InstallmentPlan {
  key: string
  description: string
  total: number
  paid: number
  entries: Entry[]
  amountTotal: number
  amountOpen: number
  nextMonth: MonthKey | null
}

/** Parcelamentos de uma pessoa/conta: agrupa por série ou por "descrição base + total de parcelas" */
export function installmentPlans(entries: Entry[]): InstallmentPlan[] {
  const groups = new Map<string, Entry[]>()
  for (const e of entries) {
    if (!e.installment_total || e.installment_total < 2) continue
    const key = e.series_id ?? `${nameKey(stripInstallment(e.description))}|${e.installment_total}`
    const list = groups.get(key)
    if (list) list.push(e)
    else groups.set(key, [e])
  }
  return [...groups.entries()]
    .map(([key, list]) => {
      const sorted = [...list].sort((a, b) => (a.installment_no ?? 0) - (b.installment_no ?? 0) || a.month.localeCompare(b.month))
      const t = summarize(sorted)
      const open = sorted.filter((e) => e.status !== 'concluido')
      return {
        key,
        description: stripInstallment(sorted[0].description),
        total: sorted[0].installment_total!,
        paid: sorted.filter((e) => e.status === 'concluido').length,
        entries: sorted,
        amountTotal: t.receitaTotal + t.despesaTotal,
        amountOpen: t.aReceber + t.aPagar,
        nextMonth: open[0]?.month ?? null,
      }
    })
    .sort((a, b) => Number(a.paid >= a.total) - Number(b.paid >= b.total) || (a.nextMonth ?? '').localeCompare(b.nextMonth ?? ''))
}
