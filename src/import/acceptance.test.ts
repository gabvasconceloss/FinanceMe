/**
 * Teste de aceite da importação (seção 4 do PROMPT):
 * depois de importar, o Resumo precisa bater exatamente com a tabela abaixo.
 * Roda sobre as funções puras de parsing + somatório (sem banco).
 *
 * Os arquivos com dados pessoais ficam fora do git (.gitignore); se não
 * estiverem na raiz do projeto, o teste é pulado.
 */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { read } from 'xlsx'
import { summarizeByMonth, type Totals } from '@/domain/summary'
import { parseSeed } from './seed'
import { parseWorkbook } from './xlsx'
import { previewMonths, toDrafts } from './normalize'
import type { ImportMonth } from './types'

const root = (f: string) => fileURLToPath(new URL(`../../${f}`, import.meta.url))
const SEED = root('seed_dados.json')
const XLSX = root('Controle_Financeiro_Gabriel.xlsx')

//                mês            receita total  já recebido  despesas   saldo
const EXPECTED: [string, number, number, number, number][] = [
  ['2025-11-01', 1767.0, 1767.0, 1767.0, 0.0],
  ['2026-07-01', 3776.48, 3776.48, 3717.0, 59.48],
  ['2026-08-01', 3417.95, 0.0, 3818.0, -400.05],
  ['2026-09-01', 6973.5, 0.0, 6430.44, 543.06],
  ['2026-10-01', 5830.0, 0.0, 5824.25, 5.75],
  ['2026-11-01', 4327.0, 0.0, 4158.88, 168.12],
  ['2026-12-01', 4350.0, 4350.0, 4485.5, -135.5],
  ['2027-01-01', 4050.0, 0.0, 3395.0, 655.0],
]

function checkTable(months: ImportMonth[]) {
  const byMonth = summarizeByMonth(toDrafts(months))
  for (const [month, receita, recebido, despesas, saldo] of EXPECTED) {
    const t = byMonth.get(month) as Totals
    expect(t, `mês ${month} ausente`).toBeDefined()
    expect({ month, receita: t.receitaTotal, recebido: t.recebido, despesas: t.despesaTotal, saldo: t.saldoPrevisto }).toEqual({
      month,
      receita,
      recebido,
      despesas,
      saldo,
    })
  }
}

describe.skipIf(!existsSync(SEED))('aceite: seed_dados.json', () => {
  const months = parseSeed(JSON.parse(readFileSync(SEED, 'utf8')))

  it('Resumo bate com a tabela da seção 4', () => checkTable(months))

  it('importa os 26 meses (nov/2025 → dez/2027)', () => {
    expect(months).toHaveLength(26)
    expect(months[0].month).toBe('2025-11-01')
    expect(months.at(-1)!.month).toBe('2027-12-01')
  })

  it('cria pessoas pelo prefixo e contas pelas despesas', () => {
    const people = new Set(months.flatMap((m) => m.receitas.map((r) => r.personName)).filter(Boolean))
    for (const p of ['Papai', 'Ryan', 'Sidia', 'Mamãe', 'Alberto', 'Leon', 'Bruno', 'Gui']) expect(people).toContain(p)
    const accounts = new Set(months.flatMap((m) => m.despesas.map((d) => d.accountName)))
    for (const a of ['Cartão 1', 'Cartão 2', 'Empréstimo']) expect(accounts).toContain(a)
  })

  it('detecta parcelas N/M e mantém valores vazios como null', () => {
    const dez = months.find((m) => m.month === '2026-12-01')!
    expect(dez.receitas.find((r) => r.description === 'Ryan - Parcelamento Negociado 2/3')!.installment).toEqual({ no: 2, total: 3 })
    const fev = months.find((m) => m.month === '2027-02-01')!
    const mamae = fev.receitas.find((r) => r.description.startsWith('Mamãe - Parcela passagem 2/4'))!
    expect(mamae.amount).toBeNull()
    expect(mamae.installment).toEqual({ no: 2, total: 4 })
  })

  it('prévia por mês', () => {
    const dez = previewMonths(months).find((p) => p.month === '2026-12-01')!
    expect(dez).toMatchObject({ nReceitas: 7, nDespesas: 3 })
    expect(dez.totals.emMaos).toBe(4350)
  })
})

describe.skipIf(!existsSync(XLSX) || !existsSync(SEED))('aceite: planilha .xlsx', () => {
  const wb = read(readFileSync(XLSX), { cellDates: true })
  const parsed = parseWorkbook(wb, { today: '2026-12-01' })
  // linhas que a planilha não somava (marcadas com ✅) ficam de fora da comparação
  const months = parsed.map((m) => ({
    ...m,
    receitas: m.receitas.filter((r) => !r.warning),
    despesas: m.despesas.filter((r) => !r.warning),
  }))
  const seed = parseSeed(JSON.parse(readFileSync(SEED, 'utf8')))

  it('Resumo bate com a tabela da seção 4', () => checkTable(months))

  it('lê exatamente as mesmas receitas que o seed (descrição, valor, status, pessoa, parcela)', () => {
    const pick = (ms: ImportMonth[]) =>
      ms.map((m) => ({
        month: m.month,
        receitas: m.receitas.map((r) => [r.description, r.amount, r.settled, r.personName, r.installment]),
      }))
    expect(pick(months)).toEqual(pick(seed))
  })

  it('lê as mesmas despesas com valor que o seed', () => {
    const pick = (ms: ImportMonth[]) =>
      ms.map((m) => ({
        month: m.month,
        despesas: m.despesas.filter((d) => d.amount != null).map((d) => [d.description, d.amount, d.settled, d.accountName]),
      }))
    expect(pick(months)).toEqual(pick(seed))
  })

  it('totais de todos os meses iguais aos do seed', () => {
    const a = summarizeByMonth(toDrafts(months))
    const b = summarizeByMonth(toDrafts(seed))
    expect([...a.entries()].map(([k, t]) => [k, t.receitaTotal, t.recebido, t.despesaTotal])).toEqual(
      [...b.entries()].map(([k, t]) => [k, t.receitaTotal, t.recebido, t.despesaTotal]),
    )
  })

  it('avisa sobre as linhas marcadas com ✅ que a planilha não somava', () => {
    const flagged = parsed.flatMap((m) => [...m.receitas, ...m.despesas].filter((r) => r.warning).map((r) => [m.month, r.description, r.amount, r.settled]))
    expect(flagged).toEqual([
      ['2027-01-01', 'Ryan - Empréstimo dia 15/12', 265, true],
      ['2027-01-01', 'Ryan - Empréstimo dia 15/12', 154, true],
    ])
  })

  it('faturas futuras sem valor entram como "a definir"; modelos vazios de meses passados não', () => {
    const mar27 = months.find((m) => m.month === '2027-03-01')!
    expect(mar27.despesas.map((d) => [d.accountName, d.amount])).toEqual([
      ['Cartão 1', null],
      ['Cartão 2', null],
      ['Empréstimo', null],
    ])
    const nov25 = months.find((m) => m.month === '2025-11-01')!
    expect(nov25.despesas.map((d) => d.accountName)).toEqual(['Cartão 1'])
  })
})
