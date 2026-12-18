import { dateInMonth, daysBetween } from './months'
import type { Account, Entry, ISODate } from './types'

export const DUE_SOON_DAYS = 5

export type DueState = 'atrasada' | 'vencendo' | 'futura' | 'paga'

export interface DueInfo {
  date: ISODate
  /** dias até o vencimento (negativo = atrasado) */
  days: number
  state: DueState
}

/** Vencimento do item: o informado, ou o dia padrão da conta dentro do mês */
export function dueDateOf(e: Pick<Entry, 'due_date' | 'month'>, account?: Pick<Account, 'due_day'> | null): ISODate | null {
  if (e.due_date) return e.due_date
  if (account?.due_day) return dateInMonth(e.month, account.due_day)
  return null
}

export function dueInfo(
  e: Pick<Entry, 'due_date' | 'month' | 'status'>,
  account: Pick<Account, 'due_day'> | null | undefined,
  today: ISODate,
): DueInfo | null {
  const date = dueDateOf(e, account)
  if (!date) return null
  const days = daysBetween(today, date)
  if (e.status === 'concluido') return { date, days, state: 'paga' }
  if (days < 0) return { date, days, state: 'atrasada' }
  if (days <= DUE_SOON_DAYS) return { date, days, state: 'vencendo' }
  return { date, days, state: 'futura' }
}

export function dueLabel(info: DueInfo): string {
  if (info.state === 'atrasada') return info.days === -1 ? 'venceu ontem' : `atrasada há ${-info.days} dias`
  if (info.state === 'vencendo') {
    if (info.days === 0) return 'vence hoje'
    if (info.days === 1) return 'vence amanhã'
    return `vence em ${info.days} dias`
  }
  return ''
}
