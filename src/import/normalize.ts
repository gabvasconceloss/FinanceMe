import { parseInstallment } from '@/domain/installments'
import { accountFromDescription, derivePersonName, nameKey, personPrefix } from '@/domain/naming'
import { summarizeByMonth, type Totals } from '@/domain/summary'
import type { MonthKey } from '@/domain/types'
import type { DraftEntry, ImportMonth, ImportRow } from './types'

/** Nomes "conhecidos": prefixos antes de " - " em todas as receitas + pessoas já cadastradas */
export function knownPeople(rawDescriptions: string[], existing: string[] = []): string[] {
  const out = new Map<string, string>()
  for (const n of existing) out.set(nameKey(n), n)
  for (const d of rawDescriptions) {
    const p = personPrefix(d)
    if (p && !out.has(nameKey(p))) out.set(nameKey(p), p)
  }
  return [...out.values()]
}

export function receitaRow(
  description: string,
  amount: number | null,
  settled: boolean,
  known: string[],
  personOverride?: string | null,
): ImportRow {
  return {
    description,
    amount,
    settled,
    personName: personOverride !== undefined ? personOverride : derivePersonName(description, known),
    accountName: null,
    accountKind: null,
    installment: parseInstallment(description),
    dueDate: null,
  }
}

export function despesaRow(description: string, amount: number | null, settled: boolean, dueDate: string | null): ImportRow {
  const acc = accountFromDescription(description)
  return {
    description,
    amount,
    settled,
    personName: null,
    accountName: acc.name,
    accountKind: acc.kind,
    installment: parseInstallment(description),
    dueDate,
  }
}

export function toDrafts(months: ImportMonth[]): DraftEntry[] {
  const out: DraftEntry[] = []
  for (const m of months) {
    const push = (type: 'receita' | 'despesa', r: ImportRow, i: number) =>
      out.push({
        type,
        month: m.month,
        description: r.description,
        personName: r.personName,
        accountName: r.accountName,
        accountKind: r.accountKind,
        amount: r.amount,
        status: r.settled ? 'concluido' : 'pendente',
        settled_amount: r.settled ? (r.amount ?? 0) : 0,
        // a data real do recebimento não existe na planilha: usamos o 1º dia do mês
        settled_at: r.settled ? m.month : null,
        due_date: r.dueDate,
        installment_no: r.installment?.no ?? null,
        installment_total: r.installment?.total ?? null,
        sort_order: i,
      })
    m.receitas.forEach((r, i) => push('receita', r, i))
    m.despesas.forEach((r, i) => push('despesa', r, i))
  }
  return out
}

export interface MonthPreview {
  month: MonthKey
  label: string
  nReceitas: number
  nDespesas: number
  totals: Totals
}

export function previewMonths(months: ImportMonth[]): MonthPreview[] {
  const byMonth = summarizeByMonth(toDrafts(months))
  return months.map((m) => ({
    month: m.month,
    label: m.label,
    nReceitas: m.receitas.length,
    nDespesas: m.despesas.length,
    totals: byMonth.get(m.month)!,
  }))
}

/** Pessoas e contas citadas na importação */
export function namesIn(months: ImportMonth[]) {
  const people = new Map<string, string>()
  const accounts = new Map<string, { name: string; kind: ImportRow['accountKind'] }>()
  for (const m of months) {
    for (const r of m.receitas) if (r.personName) people.set(nameKey(r.personName), r.personName)
    for (const r of m.despesas)
      if (r.accountName) accounts.set(nameKey(r.accountName), { name: r.accountName, kind: r.accountKind })
  }
  return { people: [...people.values()], accounts: [...accounts.values()] }
}
