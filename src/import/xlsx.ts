import type { WorkBook, WorkSheet } from 'xlsx'
import { utils } from 'xlsx'
import { parseBRL } from '@/domain/money'
import { currentMonthKey, monthLabel, parseMonthLabel } from '@/domain/months'
import { despesaRow, knownPeople, receitaRow } from './normalize'
import type { EmptyRowsPolicy, ImportMonth, ImportRow } from './types'

type Cell = string | number | boolean | Date | null
type Row = Cell[]

const norm = (v: Cell) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .trim()

const isDoneMark = (v: Cell) => /^[✔✓✅☑]/.test(String(v ?? '').trim())
const isTotalRow = (v: Cell) => /TOTAL|SALDO DO MES/.test(norm(v))

function toAmount(v: Cell): number | null {
  if (v == null || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null
  return parseBRL(String(v))
}

const pad = (n: number) => String(n).padStart(2, '0')

function toISODate(v: Cell): string | null {
  if (v == null || v === '') return null
  if (v instanceof Date && !Number.isNaN(v.getTime()))
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`
  if (typeof v === 'number') {
    // número serial do Excel (dias desde 1899-12-30)
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000)
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  }
  const s = String(v).trim()
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    return `${y}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  return null
}

interface RawLine {
  done: boolean
  /** marcada com um símbolo diferente de ✔/○ (ex.: ✅): as fórmulas da planilha não somavam */
  oddMark: boolean
  description: string
  amount: number | null
  due: string | null
}

/**
 * Lê uma seção ("RECEITAS A RECEBER" ou "FATURAS & DESPESAS"):
 * coluna A = ✔/○, B = descrição, C = valor, D = vencimento (despesas).
 * Para no primeiro "TOTAL…".
 */
function readSection(rows: Row[], titleRe: RegExp): RawLine[] {
  const start = rows.findIndex((r) => r.some((c) => titleRe.test(norm(c))))
  if (start < 0) return []
  const out: RawLine[] = []
  for (let i = start + 1; i < rows.length; i++) {
    const r = rows[i] ?? []
    const [a, b, c, d] = r
    // "TOTAL RECEBIDO" / "TOTAL DESPESAS" ficam sempre na coluna A (a B pode ter "Cartão 1 (total fatura)")
    if (isTotalRow(a)) break
    // cabeçalho da tabela ("Descrição", "Descrição / Fatura")
    if (/^DESCRICAO/.test(norm(b))) continue
    const desc = b == null ? '' : String(b).trim()
    if (!desc) continue
    const mark = String(a ?? '').trim()
    out.push({
      done: isDoneMark(a),
      oddMark: mark !== '' && !/^[✔○]/.test(mark),
      description: desc, amount: toAmount(c ?? null),
      due: toISODate(d ?? null),
    })
  }
  return out
}

function flag(row: ImportRow, l: RawLine): ImportRow {
  if (!l.oddMark) return row
  return {
    ...row,
    warning: `marcada com um símbolo diferente de ✔/○, e por isso a planilha não somava essa linha nos totais. Importada como ${l.done ? 'concluída' : 'pendente'}.`,
  }
}

export interface XlsxOptions {
  /** pessoas já cadastradas (ajuda a reconhecer "Papai Salário" etc.) */
  existingPeople?: string[]
  /**
   * Linhas sem valor: 'future' (padrão) importa só do mês atual em diante — as faturas
   * futuras "a definir" — e ignora os modelos vazios de meses passados.
   */
  emptyRows?: EmptyRowsPolicy
  today?: string
}

/** Lê a planilha original: uma aba por mês ("Dezembro 2026"); ignora o Resumo Anual. */
export function parseWorkbook(wb: WorkBook, opts: XlsxOptions = {}): ImportMonth[] {
  const policy = opts.emptyRows ?? 'future'
  const today = opts.today ?? currentMonthKey()
  const sheets: { month: string; receitas: RawLine[]; despesas: RawLine[] }[] = []

  for (const name of wb.SheetNames) {
    const month = parseMonthLabel(name.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim())
    if (!month) continue
    const ws: WorkSheet = wb.Sheets[name]
    const rows = utils.sheet_to_json<Row>(ws, { header: 1, raw: true, defval: null, blankrows: true })
    sheets.push({
      month,
      receitas: readSection(rows, /RECEITAS A RECEBER/),
      despesas: readSection(rows, /FATURAS & DESPESAS|FATURAS E DESPESAS/),
    })
  }

  const known = knownPeople(
    sheets.flatMap((s) => s.receitas.map((r) => r.description)),
    opts.existingPeople,
  )

  const keepEmpty = (month: string) => policy === 'all' || (policy === 'future' && month >= today)

  return sheets
    .map((s) => {
      const filter = (l: RawLine) => l.amount != null || keepEmpty(s.month)
      return {
        month: s.month,
        label: monthLabel(s.month),
        receitas: s.receitas.filter(filter).map((l): ImportRow => flag(receitaRow(l.description, l.amount, l.done, known), l)),
        despesas: s.despesas.filter(filter).map((l): ImportRow => flag(despesaRow(l.description, l.amount, l.done, l.due), l)),
      }
    })
    .sort((a, b) => a.month.localeCompare(b.month))
}
