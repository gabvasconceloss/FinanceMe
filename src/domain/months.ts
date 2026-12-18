import type { ISODate, MonthKey } from './types'

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const

export const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const

const pad = (n: number) => String(n).padStart(2, '0')

export function monthKey(year: number, month: number): MonthKey {
  return `${year}-${pad(month)}-01`
}

export function parseMonthKey(key: MonthKey): { year: number; month: number } {
  const [y, m] = key.split('-').map(Number)
  return { year: y, month: m }
}

export function isMonthKey(s: unknown): s is MonthKey {
  return typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])-01$/.test(s)
}

export function addMonths(key: MonthKey, n: number): MonthKey {
  const { year, month } = parseMonthKey(key)
  const idx = year * 12 + (month - 1) + n
  return monthKey(Math.floor(idx / 12), (idx % 12) + 1)
}

export function monthDiff(a: MonthKey, b: MonthKey): number {
  const pa = parseMonthKey(a)
  const pb = parseMonthKey(b)
  return (pb.year - pa.year) * 12 + (pb.month - pa.month)
}

export function currentMonthKey(date = new Date()): MonthKey {
  return monthKey(date.getFullYear(), date.getMonth() + 1)
}

export function monthKeyOfDate(iso: ISODate): MonthKey {
  return `${iso.slice(0, 7)}-01`
}

/** "Dezembro 2026" */
export function monthLabel(key: MonthKey): string {
  const { year, month } = parseMonthKey(key)
  return `${MONTH_NAMES[month - 1]} ${year}`
}

/** "dez/26" */
export function monthShort(key: MonthKey): string {
  const { year, month } = parseMonthKey(key)
  return `${MONTH_SHORT[month - 1]}/${String(year).slice(2)}`
}

/** "Dezembro" */
export function monthName(key: MonthKey): string {
  return MONTH_NAMES[parseMonthKey(key).month - 1]
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/** "Dezembro 2026" / "dezembro de 2026" / "Março 2027" → '2026-12-01' */
export function parseMonthLabel(label: string): MonthKey | null {
  const m = normalize(label).match(/^([a-z]+)(?:\s+de)?\s+(\d{4})$/)
  if (!m) return null
  const idx = MONTH_NAMES.findIndex((n) => normalize(n) === m[1])
  if (idx < 0) return null
  return monthKey(Number(m[2]), idx + 1)
}

/** '2026-12' (usado na URL) ↔ '2026-12-01' */
export function monthParam(key: MonthKey): string {
  return key.slice(0, 7)
}

export function monthFromParam(param: string | null | undefined): MonthKey | null {
  if (!param || !/^\d{4}-(0[1-9]|1[0-2])$/.test(param)) return null
  return `${param}-01`
}

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(): ISODate {
  return toISODate(new Date())
}

export function parseISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Dia `day` dentro do mês `key`, limitado ao último dia do mês (ex.: 31 em fevereiro → 28/29) */
export function dateInMonth(key: MonthKey, day: number): ISODate {
  const { year, month } = parseMonthKey(key)
  const last = new Date(year, month, 0).getDate()
  return `${year}-${pad(month)}-${pad(Math.min(Math.max(1, day), last))}`
}

/** Desloca uma data ISO em N meses mantendo o dia (limitado ao fim do mês) */
export function shiftDateMonths(iso: ISODate, n: number): ISODate {
  const day = Number(iso.slice(8, 10))
  return dateInMonth(addMonths(monthKeyOfDate(iso), n), day)
}

/** Diferença em dias (b − a), ignorando horário */
export function daysBetween(a: ISODate, b: ISODate): number {
  const ms = parseISODate(b).getTime() - parseISODate(a).getTime()
  return Math.round(ms / 86_400_000)
}

export function formatDateBR(iso: ISODate | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** "17 dez" */
export function formatDayShort(iso: ISODate): string {
  const { month } = parseMonthKey(monthKeyOfDate(iso))
  return `${Number(iso.slice(8, 10))} ${MONTH_SHORT[month - 1]}`
}

export function monthsRange(from: MonthKey, to: MonthKey): MonthKey[] {
  const out: MonthKey[] = []
  for (let k = from; k <= to; k = addMonths(k, 1)) out.push(k)
  return out
}
