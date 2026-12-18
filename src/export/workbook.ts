/**
 * Exporta para .xlsx no MESMO layout da planilha original:
 * aba "📊 Resumo Anual" + uma aba por mês ("Dezembro 2026") com
 * RECEITAS A RECEBER (✔/○, descrição, valor) e FATURAS & DESPESAS
 * (✔/○, descrição, valor, vencimento, situação), com as fórmulas de total.
 *
 * O arquivo gerado pode ser importado de volta (round-trip testado).
 */
import type { CellObject, WorkBook, WorkSheet } from 'xlsx'
import { utils } from 'xlsx'
import { parseInstallment, withInstallment } from '@/domain/installments'
import { accountFromDescription, derivePersonName, nameKey } from '@/domain/naming'
import { MONTH_NAMES, monthLabel, parseISODate, parseMonthKey } from '@/domain/months'
import { remainingOf, summarizeByMonth, type Totals } from '@/domain/summary'
import type { Account, Entry, MonthKey, Person } from '@/domain/types'

const BRL = '"R$" #,##0.00'
const DATE = 'dd/mm/yyyy'
const BLANK_ROWS = 3

/** Linha de planilha: uma entrada pode virar duas (parcial = parte paga + restante) */
interface SheetLine {
  done: boolean
  description: string
  amount: number | null
  due: string | null
  note: string | null
}

/**
 * Descrição como a planilha espera, para a importação reconhecer de volta:
 * - receita com pessoa → "Pessoa - descrição" (se a descrição ainda não indicar a pessoa)
 * - despesa com conta → "Conta (descrição)" (se a descrição não for a própria conta)
 * - parcela → "… N/M"
 */
export function sheetDescription(e: Entry, people: Map<string, Person>, accounts: Map<string, Account>): string {
  let d = e.description.trim()
  if (e.installment_no && e.installment_total && !parseInstallment(d)) d = withInstallment(d, e.installment_no, e.installment_total)
  if (e.type === 'receita') {
    const person = e.person_id ? people.get(e.person_id) : undefined
    if (person) {
      const derived = derivePersonName(d, [person.name])
      if (!derived || nameKey(derived) !== nameKey(person.name)) d = d ? `${person.name} - ${d}` : person.name
    }
  } else {
    const account = e.account_id ? accounts.get(e.account_id) : undefined
    if (account && nameKey(accountFromDescription(d).name) !== nameKey(account.name)) {
      d = d ? `${account.name} (${d})` : account.name
    }
  }
  return d || '(sem descrição)'
}

function linesOf(e: Entry, desc: string): SheetLine[] {
  const due = e.type === 'despesa' ? e.due_date : null
  if (e.status === 'parcial' && e.amount != null) {
    const paid = e.settled_amount
    const rest = remainingOf(e)
    const verb = e.type === 'receita' ? 'recebida' : 'paga'
    return [
      { done: true, description: desc, amount: paid, due, note: `Parte ${verb}` },
      { done: false, description: desc, amount: rest, due, note: 'Restante' },
    ]
  }
  const done = e.status === 'concluido'
  return [{ done, description: desc, amount: e.amount, due, note: null }]
}

const serial = (iso: string) => {
  const d = parseISODate(iso)
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86_400_000)
}

const ref = (c: number, r: number) => utils.encode_cell({ c, r })
const A1 = (col: string, row0: number) => `${col}${row0 + 1}`
const quoteSheet = (name: string) => `'${name.replace(/'/g, "''")}'`

class SheetBuilder {
  ws: WorkSheet = {}
  merges: { s: { c: number; r: number }; e: { c: number; r: number } }[] = []
  maxRow = 0
  maxCol = 0

  set(c: number, r: number, cell: CellObject) {
    this.ws[ref(c, r)] = cell
    this.maxRow = Math.max(this.maxRow, r)
    this.maxCol = Math.max(this.maxCol, c)
  }
  text(c: number, r: number, v: string) {
    this.set(c, r, { t: 's', v })
  }
  money(c: number, r: number, v: number | null, f?: string) {
    if (v == null && !f) this.set(c, r, { t: 'z', z: BRL } as CellObject)
    else this.set(c, r, { t: 'n', v: v ?? 0, z: BRL, ...(f ? { f } : {}) })
  }
  date(c: number, r: number, iso: string | null) {
    if (iso) this.set(c, r, { t: 'n', v: serial(iso), z: DATE })
  }
  merge(r: number, c0: number, c1: number) {
    this.merges.push({ s: { c: c0, r }, e: { c: c1, r } })
  }
  done(cols: number[]): WorkSheet {
    this.ws['!ref'] = utils.encode_range({ s: { c: 0, r: 0 }, e: { c: this.maxCol, r: this.maxRow } })
    this.ws['!merges'] = this.merges
    this.ws['!cols'] = cols.map((wch) => ({ wch }))
    return this.ws
  }
}

const round2 = (v: number) => Math.round(v * 100) / 100
const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Monta a aba de um mês. Devolve onde ficaram os totais (para o Resumo Anual). */
function monthSheet(
  month: MonthKey,
  entries: Entry[],
  totals: Totals,
  people: Map<string, Person>,
  accounts: Map<string, Account>,
) {
  const b = new SheetBuilder()
  const { month: mm, year } = parseMonthKey(month)
  const byOrder = (a: Entry, z: Entry) => a.sort_order - z.sort_order || a.description.localeCompare(z.description, 'pt-BR')
  const receitas = entries
    .filter((e) => e.type === 'receita')
    .sort(byOrder)
    .flatMap((e) => linesOf(e, sheetDescription(e, people, accounts)))
  const despesas = entries
    .filter((e) => e.type === 'despesa')
    .sort(byOrder)
    .flatMap((e) => linesOf(e, sheetDescription(e, people, accounts)))

  b.text(0, 0, `💰  CONTROLE FINANCEIRO — ${MONTH_NAMES[mm - 1].toUpperCase()} ${year}`)
  b.merge(0, 0, 4)

  // ── receitas
  let r = 2
  b.text(0, r, '📥  RECEITAS A RECEBER')
  b.merge(r, 0, 4)
  r++
  b.text(0, r, '✔ = Recebido   ○ = Pendente   |   Para marcar: clique na célula da coluna ✓ e digite ✔ ou ○')
  b.merge(r, 0, 4)
  r++
  b.text(1, r, 'Descrição')
  b.text(2, r, 'Valor (R$)')
  r++
  const recStart = r
  for (const l of receitas) {
    b.text(0, r, l.done ? '✔' : '○')
    b.text(1, r, l.description)
    b.money(2, r, l.amount)
    if (l.note) b.text(3, r, l.note)
    r++
  }
  for (let i = 0; i < BLANK_ROWS; i++, r++) {
    b.text(0, r, '○')
    b.money(2, r, null)
  }
  const recEnd = r - 1
  const range = (col: string) => `${A1(col, recStart)}:${A1(col, recEnd)}`
  const rowRecebido = r
  b.text(0, r, '✔  TOTAL RECEBIDO')
  b.merge(r, 0, 1)
  b.money(2, r, totals.recebido, `SUMIF(${range('A')},"✔",${range('C')})`)
  r++
  const rowPendente = r
  b.text(0, r, '○  TOTAL PENDENTE')
  b.merge(r, 0, 1)
  b.money(2, r, round2(totals.receitaTotal - totals.recebido), `SUMIF(${range('A')},"○",${range('C')})`)
  r++
  const rowGeral = r
  b.text(0, r, 'TOTAL GERAL (RECEITAS)')
  b.merge(r, 0, 1)
  b.money(2, r, totals.receitaTotal, `${A1('C', rowRecebido)}+${A1('C', rowPendente)}`)
  r += 2

  // ── despesas
  b.text(0, r, '💳  FATURAS & DESPESAS DO MÊS')
  b.merge(r, 0, 4)
  r++
  b.text(0, r, '✔ = Pago   ○ = Pendente   |   Preencha a fatura do cartão e marque ✔ quando pagar')
  b.merge(r, 0, 4)
  r++
  b.text(1, r, 'Descrição / Fatura')
  b.text(2, r, 'Valor (R$)')
  b.text(3, r, 'Vencimento')
  b.text(4, r, 'Situação')
  r++
  const despStart = r
  for (const l of despesas) {
    b.text(0, r, l.done ? '✔' : '○')
    b.text(1, r, l.description)
    b.money(2, r, l.amount)
    b.date(3, r, l.due)
    b.text(4, r, l.note ?? (l.done ? 'Pago' : 'Pendente'))
    r++
  }
  for (let i = 0; i < BLANK_ROWS; i++, r++) {
    b.text(0, r, '○')
    b.money(2, r, null)
    b.text(4, r, 'Pendente')
  }
  const despEnd = r - 1
  const rowDespesas = r
  b.text(0, r, 'TOTAL DESPESAS')
  b.merge(r, 0, 1)
  b.money(2, r, totals.despesaTotal, `SUM(${A1('C', despStart)}:${A1('C', despEnd)})`)
  r += 2

  const rowSaldo = r
  const saldo = totals.saldoPrevisto
  const diff = `${A1('C', rowGeral)}-${A1('C', rowDespesas)}`
  b.set(0, r, {
    t: 's',
    v: `${saldo >= 0 ? '✅' : '⚠️'}  SALDO DO MÊS:  R$ ${fmt(saldo)}`,
    f: `IF((${diff})>=0,"✅  SALDO DO MÊS:  R$ "&TEXT(${diff},"#,##0.00"),"⚠️  SALDO DO MÊS:  R$ "&TEXT(${diff},"#,##0.00"))`,
  })
  b.merge(r, 0, 4)
  b.money(5, r, saldo, diff)
  r++
  b.text(0, r, '💡 Exportado do FinanceMe. Para marcar: digite ✔ (recebido/pago) ou ○ (pendente) na coluna A.')
  b.merge(r, 0, 4)

  return {
    ws: b.done([7, 36, 14, 14, 16, 2]),
    cells: {
      receita: A1('C', rowGeral),
      recebido: A1('C', rowRecebido),
      pendente: A1('C', rowPendente),
      despesas: A1('C', rowDespesas),
      saldo: A1('F', rowSaldo),
    },
  }
}

export interface WorkbookInput {
  entries: Entry[]
  people: Person[]
  accounts: Account[]
  /** meses a exportar (padrão: todos com lançamentos) */
  months?: MonthKey[]
}

export function buildWorkbook({ entries, people, accounts, months }: WorkbookInput): WorkBook {
  const peopleMap = new Map(people.map((p) => [p.id, p]))
  const accountsMap = new Map(accounts.map((a) => [a.id, a]))
  const byMonth = summarizeByMonth(entries)
  const list = (months ?? [...byMonth.keys()]).filter((m) => byMonth.has(m)).sort()

  const wb = utils.book_new()
  const sheets = list.map((m) => {
    const name = monthLabel(m)
    const s = monthSheet(
      m,
      entries.filter((e) => e.month === m),
      byMonth.get(m)!,
      peopleMap,
      accountsMap,
    )
    return { month: m, name, ...s }
  })

  // ── Resumo Anual
  const b = new SheetBuilder()
  b.text(0, 0, '📊  RESUMO ANUAL — CONTROLE FINANCEIRO')
  b.merge(0, 0, 5)
  b.text(0, 1, 'Visão geral consolidada · Clique em cada aba para ver o mês detalhado')
  b.merge(1, 0, 5)
  ;['Mês', 'Receita Total (R$)', 'Já Recebido (R$)', 'Pendente (R$)', 'Despesas (R$)', 'Saldo (R$)'].forEach((h, c) =>
    b.text(c, 3, h),
  )
  let r = 4
  let lastYear = -1
  const monthRows: number[] = []
  for (const s of sheets) {
    const { year } = parseMonthKey(s.month)
    if (year !== lastYear) {
      b.text(0, r, `── ${year} ──`)
      b.merge(r, 0, 5)
      r++
      lastYear = year
    }
    const t = byMonth.get(s.month)!
    const q = quoteSheet(s.name)
    b.text(0, r, s.name)
    b.money(1, r, t.receitaTotal, `${q}!${s.cells.receita}`)
    b.money(2, r, t.recebido, `${q}!${s.cells.recebido}`)
    b.money(3, r, round2(t.receitaTotal - t.recebido), `${q}!${s.cells.pendente}`)
    b.money(4, r, t.despesaTotal, `${q}!${s.cells.despesas}`)
    b.money(5, r, t.saldoPrevisto, `${q}!${s.cells.saldo}`)
    monthRows.push(r)
    r++
  }
  r++
  b.text(0, r, 'TOTAL GERAL')
  const sumOf = (col: string, pick: (t: Totals) => number) => {
    const v = Math.round(sheets.reduce((acc, s) => acc + pick(byMonth.get(s.month)!), 0) * 100) / 100
    const f = monthRows.length ? monthRows.map((row) => A1(col, row)).join('+') : undefined
    return [v, f] as const
  }
  b.money(1, r, ...sumOf('B', (t) => t.receitaTotal))
  b.money(2, r, ...sumOf('C', (t) => t.recebido))
  b.money(3, r, ...sumOf('D', (t) => t.receitaTotal - t.recebido))
  b.money(4, r, ...sumOf('E', (t) => t.despesaTotal))
  b.money(5, r, ...sumOf('F', (t) => t.saldoPrevisto))

  utils.book_append_sheet(wb, b.done([22, 16, 16, 16, 16, 16, 2]), '📊 Resumo Anual')
  for (const s of sheets) utils.book_append_sheet(wb, s.ws, s.name)
  return wb
}
