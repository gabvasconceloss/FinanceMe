import type { AccountKind, EntryStatus, EntryType, ISODate, MonthKey } from '@/domain/types'

/** Uma linha lida da planilha ou do seed, ainda sem ids */
export interface ImportRow {
  description: string
  amount: number | null
  settled: boolean
  personName: string | null
  accountName: string | null
  accountKind: AccountKind | null
  installment: { no: number; total: number } | null
  dueDate: ISODate | null
  /** aviso para mostrar na prévia (ex.: linha que a planilha não somava) */
  warning?: string
}

export interface ImportMonth {
  month: MonthKey
  label: string
  receitas: ImportRow[]
  despesas: ImportRow[]
}

/** Lançamento pronto para gravar (falta só resolver pessoa/conta em ids) */
export interface DraftEntry {
  type: EntryType
  month: MonthKey
  description: string
  personName: string | null
  accountName: string | null
  accountKind: AccountKind | null
  amount: number | null
  status: EntryStatus
  settled_amount: number
  settled_at: ISODate | null
  due_date: ISODate | null
  installment_no: number | null
  installment_total: number | null
  sort_order: number
}

/** Política para linhas sem valor ("a definir") */
export type EmptyRowsPolicy = 'all' | 'future' | 'none'
