/** 'YYYY-MM-01' — sempre o dia 1 do mês de competência */
export type MonthKey = string
/** 'YYYY-MM-DD' */
export type ISODate = string

export type EntryType = 'receita' | 'despesa'
export type EntryStatus = 'pendente' | 'parcial' | 'concluido'
export type AccountKind = 'cartao' | 'emprestimo' | 'outro'
export type SeriesKind = 'parcelamento' | 'recorrente'

export interface Person {
  id: string
  name: string
  color: string
  phone: string | null
  archived: boolean
  created_at?: string
  updated_at?: string
}

export interface Account {
  id: string
  name: string
  kind: AccountKind
  due_day: number | null
  color: string
  archived: boolean
  created_at?: string
  updated_at?: string
}

export interface Series {
  id: string
  kind: SeriesKind
  type: EntryType
  description: string
  person_id: string | null
  account_id: string | null
  amount: number | null
  total_installments: number | null
  start_month: MonthKey
  end_month: MonthKey | null
  created_at?: string
  updated_at?: string
}

export interface Entry {
  id: string
  type: EntryType
  month: MonthKey
  description: string
  person_id: string | null
  account_id: string | null
  amount: number | null
  status: EntryStatus
  settled_amount: number
  settled_at: ISODate | null
  due_date: ISODate | null
  series_id: string | null
  installment_no: number | null
  installment_total: number | null
  notes: string | null
  sort_order: number
  created_at?: string
  updated_at?: string
}

/** Campos mínimos para calcular somatórios (vale para Entry e para rascunhos de importação) */
export type SummableEntry = Pick<Entry, 'type' | 'amount' | 'settled_amount' | 'status'>

export type NewEntry = Omit<Entry, 'id' | 'created_at' | 'updated_at'> & { id?: string }
