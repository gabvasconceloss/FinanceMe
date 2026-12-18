import { addMonths, shiftDateMonths } from './months'
import { splitAmount } from './money'
import type { EntryType, ISODate, MonthKey, NewEntry, Series } from './types'

const INSTALLMENT_RE = /\(?\b(\d{1,2})\s*\/\s*(\d{1,2})\b\)?/g

/** Detecta "N/M" na descrição: "Ryan - Parcelamento 2/3", "Papai - (1/4)", "Parcelamento (5/8)" */
export function parseInstallment(description: string): { no: number; total: number } | null {
  let found: { no: number; total: number } | null = null
  for (const m of description.matchAll(INSTALLMENT_RE)) {
    const no = Number(m[1])
    const total = Number(m[2])
    if (no >= 1 && total >= 2 && no <= total) found = { no, total }
  }
  return found
}

/** Remove o "N/M" e restos de pontuação: "Papai - (1/4)" → "Papai"; "Ryan - Parcelamento Negociado 2/3" → "Ryan - Parcelamento Negociado" */
export function stripInstallment(description: string): string {
  return description
    .replace(INSTALLMENT_RE, (match, a: string, b: string) => (Number(a) <= Number(b) ? '' : match))
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s\-–—:]+$/, '')
    .trim()
}

export function withInstallment(base: string, no: number, total: number): string {
  return `${base.trim()} ${no}/${total}`
}

export interface PlanInput {
  type: EntryType
  description: string
  person_id: string | null
  account_id: string | null
  /** valor informado (por parcela ou total, conforme `amountIsTotal`) */
  amount: number | null
  startMonth: MonthKey
  due_date: ISODate | null
  notes?: string | null
}

export interface Plan {
  series: Omit<Series, 'id' | 'created_at' | 'updated_at'> & { id: string }
  entries: (NewEntry & { id: string })[]
}

const uuid = () => crypto.randomUUID()

function baseEntry(input: PlanInput, seriesId: string): Omit<NewEntry, 'month' | 'amount' | 'description' | 'due_date'> {
  return {
    type: input.type,
    person_id: input.person_id,
    account_id: input.account_id,
    status: 'pendente',
    settled_amount: 0,
    settled_at: null,
    series_id: seriesId,
    installment_no: null,
    installment_total: null,
    notes: input.notes ?? null,
    sort_order: 0,
  }
}

/** Gera N lançamentos "1/N, 2/N…" em meses consecutivos a partir de `startMonth`. */
export function planInstallments(input: PlanInput & { count: number; amountIsTotal: boolean }): Plan {
  const { count } = input
  if (count < 2) throw new Error('Parcelamento precisa de pelo menos 2 parcelas')
  const seriesId = uuid()
  const base = stripInstallment(input.description)
  const amounts =
    input.amount == null
      ? Array.from({ length: count }, () => null)
      : input.amountIsTotal
        ? splitAmount(input.amount, count)
        : Array.from({ length: count }, () => input.amount)
  const perInstallment = amounts[0]
  const entries = amounts.map((amount, i) => ({
    ...baseEntry(input, seriesId),
    id: uuid(),
    month: addMonths(input.startMonth, i),
    description: withInstallment(base, i + 1, count),
    amount,
    due_date: input.due_date ? shiftDateMonths(input.due_date, i) : null,
    installment_no: i + 1,
    installment_total: count,
  }))
  return {
    series: {
      id: seriesId,
      kind: 'parcelamento',
      type: input.type,
      description: base,
      person_id: input.person_id,
      account_id: input.account_id,
      amount: perInstallment,
      total_installments: count,
      start_month: input.startMonth,
      end_month: addMonths(input.startMonth, count - 1),
    },
    entries,
  }
}

/** Quantos meses à frente materializamos para séries recorrentes sem fim */
export const RECURRING_HORIZON = 12

/** Gera lançamentos mensais de `startMonth` até `endMonth` (ou RECURRING_HORIZON meses, se sem fim). */
export function planRecurring(input: PlanInput & { endMonth: MonthKey | null }): Plan {
  const seriesId = uuid()
  const last = input.endMonth ?? addMonths(input.startMonth, RECURRING_HORIZON - 1)
  const entries: Plan['entries'] = []
  for (let i = 0, m = input.startMonth; m <= last; i++, m = addMonths(m, 1)) {
    entries.push({
      ...baseEntry(input, seriesId),
      id: uuid(),
      month: m,
      description: input.description.trim(),
      amount: input.amount,
      due_date: input.due_date ? shiftDateMonths(input.due_date, i) : null,
    })
  }
  return {
    series: {
      id: seriesId,
      kind: 'recorrente',
      type: input.type,
      description: input.description.trim(),
      person_id: input.person_id,
      account_id: input.account_id,
      amount: input.amount,
      total_installments: null,
      start_month: input.startMonth,
      end_month: input.endMonth,
    },
    entries,
  }
}

/**
 * Para séries recorrentes sem fim: devolve os lançamentos que faltam para manter
 * `RECURRING_HORIZON` meses à frente de `today`.
 */
export function extendRecurring(
  series: Series,
  existingMonths: MonthKey[],
  todayMonth: MonthKey,
): (NewEntry & { id: string })[] {
  // sem fim definido e ainda com lançamentos (se o usuário apagou todos, a série acabou)
  if (series.kind !== 'recorrente' || series.end_month || existingMonths.length === 0) return []
  const target = addMonths(todayMonth, RECURRING_HORIZON - 1)
  const have = new Set(existingMonths)
  const lastExisting = existingMonths.reduce((a, b) => (a > b ? a : b))
  let m = addMonths(lastExisting, 1)
  const out: (NewEntry & { id: string })[] = []
  for (; m <= target; m = addMonths(m, 1)) {
    if (have.has(m)) continue
    out.push({
      id: uuid(),
      type: series.type,
      month: m,
      description: series.description,
      person_id: series.person_id,
      account_id: series.account_id,
      amount: series.amount,
      status: 'pendente',
      settled_amount: 0,
      settled_at: null,
      due_date: null,
      series_id: series.id,
      installment_no: null,
      installment_total: null,
      notes: null,
      sort_order: 0,
    })
  }
  return out
}
