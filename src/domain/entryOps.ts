import { fromCents, toCents } from './money'
import type { Entry, ISODate } from './types'

type Settleable = Pick<Entry, 'amount' | 'settled_amount' | 'status'>
export type SettlePatch = Pick<Entry, 'status' | 'settled_amount' | 'settled_at'>

export const isDone = (e: Pick<Entry, 'status'>) => e.status === 'concluido'

/** Marcar concluído ⇒ settled_amount = amount, settled_at = hoje */
export function settlePatch(e: Settleable, today: ISODate): SettlePatch {
  return { status: 'concluido', settled_amount: e.amount ?? e.settled_amount ?? 0, settled_at: today }
}

/** Desmarcar ⇒ zera */
export function unsettlePatch(): SettlePatch {
  return { status: 'pendente', settled_amount: 0, settled_at: null }
}

export function togglePatch(e: Settleable, today: ISODate): SettlePatch {
  return isDone(e) ? unsettlePatch() : settlePatch(e, today)
}

/** Valor parcial ⇒ status = parcial (ou concluído se cobrir o total) */
export function partialPatch(e: Settleable, value: number, today: ISODate): SettlePatch {
  const v = toCents(value)
  if (v <= 0) return unsettlePatch()
  if (e.amount != null && v >= toCents(e.amount)) return { status: 'concluido', settled_amount: e.amount, settled_at: today }
  return { status: 'parcial', settled_amount: fromCents(v), settled_at: today }
}

/** Ao mudar o valor de um item, mantém o status coerente */
export function amountChangePatch(e: Settleable, newAmount: number | null): Partial<Entry> {
  if (e.status === 'concluido') return { amount: newAmount, settled_amount: newAmount ?? e.settled_amount }
  if (e.status === 'parcial' && newAmount != null && toCents(e.settled_amount) >= toCents(newAmount)) {
    return { amount: newAmount, status: 'concluido', settled_amount: newAmount }
  }
  return { amount: newAmount }
}

/** Ordenação dentro de um grupo: pendentes primeiro, concluídos no fim */
export function compareEntries(a: Entry, b: Entry): number {
  const da = isDone(a) ? 1 : 0
  const db = isDone(b) ? 1 : 0
  if (da !== db) return da - db
  if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
  return (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.description.localeCompare(b.description, 'pt-BR')
}
