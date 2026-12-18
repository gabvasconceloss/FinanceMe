import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { read, write } from 'xlsx'
import { summarizeByMonth } from '@/domain/summary'
import type { Account, Entry, Person } from '@/domain/types'
import { parseWorkbook } from '@/import/xlsx'
import { parseSeed } from '@/import/seed'
import { toDrafts } from '@/import/normalize'
import type { ImportMonth } from '@/import/types'
import { buildWorkbook, sheetDescription } from './workbook'
import { backupOverdue, buildBackup, isBackupJson, parseBackup } from './backup'

const people: Person[] = [
  { id: 'p1', name: 'Ryan', color: '#257de0', phone: null, archived: false },
  { id: 'p2', name: 'Papai', color: '#f47230', phone: '11999990000', archived: false },
]
const accounts: Account[] = [
  { id: 'a1', name: 'Cartão 1', kind: 'cartao', due_day: 10, color: '#6a4ce2', archived: false },
  { id: 'a2', name: 'Empréstimo', kind: 'emprestimo', due_day: 15, color: '#257de0', archived: false },
]

let n = 0
function entry(p: Partial<Entry> & Pick<Entry, 'type' | 'month' | 'description'>): Entry {
  const status = p.status ?? 'pendente'
  return {
    id: `e${++n}`,
    person_id: null,
    account_id: null,
    amount: null,
    settled_amount: status === 'concluido' ? (p.amount ?? 0) : 0,
    settled_at: status === 'pendente' ? null : p.month,
    due_date: null,
    series_id: null,
    installment_no: null,
    installment_total: null,
    notes: null,
    sort_order: n,
    ...p,
    status,
  }
}

const entries: Entry[] = [
  entry({ type: 'receita', month: '2026-11-01', description: 'Ryan - Uber', person_id: 'p1', amount: 22.8, status: 'concluido' }),
  // descrição sem o nome da pessoa (criada no app)
  entry({ type: 'receita', month: '2026-11-01', description: 'Pizza', person_id: 'p2', amount: 35 }),
  // parcial: vira "parte recebida" + "restante"
  entry({
    type: 'receita',
    month: '2026-12-01',
    description: 'Empréstimo',
    person_id: 'p1',
    amount: 200,
    status: 'parcial',
    settled_amount: 80,
    installment_no: 2,
    installment_total: 3,
  }),
  entry({ type: 'receita', month: '2026-12-01', description: 'Papai - Ajuda de custo', person_id: 'p2', amount: 125, status: 'concluido' }),
  entry({ type: 'despesa', month: '2026-11-01', description: 'Cartão 1 (total fatura)', account_id: 'a1', amount: 1998.5, status: 'concluido', due_date: '2026-11-10' }),
  entry({ type: 'despesa', month: '2026-12-01', description: 'Cartão 1 (total fatura)', account_id: 'a1', amount: null, due_date: '2026-12-10' }),
  entry({ type: 'despesa', month: '2026-12-01', description: 'Empréstimo (parcela) 3/12', account_id: 'a2', amount: 265, status: 'parcial', settled_amount: 100 }),
  // despesa cuja descrição não diz a conta
  entry({ type: 'despesa', month: '2026-12-01', description: 'Netflix', account_id: 'a1', amount: 55.9 }),
]

const roundTrip = (wb: ReturnType<typeof buildWorkbook>, existingPeople: string[]) =>
  parseWorkbook(read(write(wb, { type: 'buffer', bookType: 'xlsx' })), { emptyRows: 'all', existingPeople, today: '2026-12-01' })

const pickTotals = (m: Map<string, ReturnType<typeof summarizeByMonth> extends Map<string, infer T> ? T : never>) =>
  Object.fromEntries(
    [...m].map(([k, t]) => [k, { receita: t.receitaTotal, recebido: t.recebido, despesas: t.despesaTotal, saldo: t.saldoPrevisto }]),
  )

describe('exportação .xlsx', () => {
  it('tem o Resumo Anual e uma aba por mês, no layout da planilha', () => {
    const wb = buildWorkbook({ entries, people, accounts })
    expect(wb.SheetNames).toEqual(['📊 Resumo Anual', 'Novembro 2026', 'Dezembro 2026'])
    const dez = wb.Sheets['Dezembro 2026']
    expect(dez.A3.v).toBe('📥  RECEITAS A RECEBER')
    expect(dez.B5.v).toBe('Descrição')
    // fórmulas de total, como na original
    const total = Object.values(dez).find((c) => typeof c === 'object' && c && 'f' in c && String(c.f).startsWith('SUMIF'))
    expect(total).toBeDefined()
    const resumo = wb.Sheets['📊 Resumo Anual']
    expect(resumo.A4.v).toBe('Mês')
    expect(resumo.B6.f).toMatch(/^'Novembro 2026'!C\d+$/)
  })

  it('a descrição leva pessoa, conta e parcela para a importação reconhecer', () => {
    const pm = new Map(people.map((p) => [p.id, p]))
    const am = new Map(accounts.map((a) => [a.id, a]))
    expect(sheetDescription(entries[1], pm, am)).toBe('Papai - Pizza')
    expect(sheetDescription(entries[0], pm, am)).toBe('Ryan - Uber')
    expect(sheetDescription(entries[2], pm, am)).toBe('Ryan - Empréstimo 2/3')
    expect(sheetDescription(entries[7], pm, am)).toBe('Cartão 1 (Netflix)')
    expect(sheetDescription(entries[4], pm, am)).toBe('Cartão 1 (total fatura)')
  })

  it('round-trip: exportar e importar de volta dá os mesmos totais, pessoas e contas', () => {
    const months = roundTrip(buildWorkbook({ entries, people, accounts }), ['Ryan', 'Papai'])
    expect(pickTotals(summarizeByMonth(toDrafts(months)))).toEqual(pickTotals(summarizeByMonth(entries)))

    const dez = months.find((m) => m.month === '2026-12-01')!
    expect(dez.receitas.map((r) => r.personName)).toEqual(['Ryan', 'Ryan', 'Papai'])
    expect(dez.receitas[0].installment).toEqual({ no: 2, total: 3 })
    expect(dez.despesas.map((d) => d.accountName)).toEqual(['Cartão 1', 'Empréstimo', 'Empréstimo', 'Cartão 1'])
    expect(dez.despesas[0].dueDate).toBe('2026-12-10')
    expect(dez.despesas[0].amount).toBeNull()
  })

  const SEED = fileURLToPath(new URL('../../seed_dados.json', import.meta.url))
  it.skipIf(!existsSync(SEED))('round-trip com os dados reais do seed', () => {
    const seed = parseSeed(JSON.parse(readFileSync(SEED, 'utf8')))
    const { entries: es, people: ps, accounts: as } = materialize(seed)
    const months = roundTrip(buildWorkbook({ entries: es, people: ps, accounts: as }), ps.map((p) => p.name))
    expect(pickTotals(summarizeByMonth(toDrafts(months)))).toEqual(pickTotals(summarizeByMonth(es)))
    expect(months).toHaveLength(seed.length)
  })
})

/** Converte o resultado do parse em entidades com id (como o applyImport faz) */
function materialize(months: ImportMonth[]) {
  const ps = new Map<string, Person>()
  const as = new Map<string, Account>()
  const es: Entry[] = toDrafts(months).map((d, i) => {
    if (d.personName && !ps.has(d.personName))
      ps.set(d.personName, { id: `p${ps.size}`, name: d.personName, color: '#000000', phone: null, archived: false })
    if (d.accountName && !as.has(d.accountName))
      as.set(d.accountName, { id: `a${as.size}`, name: d.accountName, kind: d.accountKind ?? 'outro', due_day: null, color: '#000000', archived: false })
    return {
      id: `s${i}`,
      type: d.type,
      month: d.month,
      description: d.description,
      person_id: d.personName ? ps.get(d.personName)!.id : null,
      account_id: d.accountName ? as.get(d.accountName)!.id : null,
      amount: d.amount,
      status: d.status,
      settled_amount: d.settled_amount,
      settled_at: d.settled_at,
      due_date: d.due_date,
      series_id: null,
      installment_no: d.installment_no,
      installment_total: d.installment_total,
      notes: null,
      sort_order: d.sort_order,
    }
  })
  return { entries: es, people: [...ps.values()], accounts: [...as.values()] }
}

describe('backup JSON', () => {
  it('ida e volta preserva tudo', () => {
    const b = buildBackup({ people, accounts, series: [], entries }, '1.0.0', new Date('2026-12-17T12:00:00Z'))
    const raw = JSON.parse(JSON.stringify(b))
    expect(isBackupJson(raw)).toBe(true)
    const parsed = parseBackup(raw)
    expect(parsed.data.entries).toEqual(entries)
    expect(parsed.data.people).toEqual(people)
  })

  it('referência quebrada vira null; arquivo inválido dá erro amigável', () => {
    const b = buildBackup({ people: [], accounts, series: [], entries: [entries[0]] })
    expect(parseBackup(JSON.parse(JSON.stringify(b))).data.entries[0].person_id).toBeNull()
    expect(() => parseBackup({ format: 'financeme-backup', version: 1, exported_at: 'x', data: { entries: [{ id: 1 }] } })).toThrow(
      /Backup inválido/,
    )
    expect(isBackupJson({ meses: [] })).toBe(false)
  })

  it('aceita backup antigo (de quando o app se chamava Caixa)', () => {
    const b = buildBackup({ people, accounts, series: [], entries })
    const old = { ...JSON.parse(JSON.stringify(b)), format: 'caixa-backup' }
    expect(isBackupJson(old)).toBe(true)
    expect(parseBackup(old).format).toBe('financeme-backup')
    expect(parseBackup(old).data.entries).toHaveLength(entries.length)
  })

  it('lembrete de backup depois de 30 dias', () => {
    const now = new Date('2026-12-17')
    expect(backupOverdue(null, now)).toBe(true)
    expect(backupOverdue(new Date('2026-12-01'), now)).toBe(false)
    expect(backupOverdue(new Date('2026-11-10'), now)).toBe(true)
  })
})
