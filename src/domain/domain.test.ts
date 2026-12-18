import { describe, expect, it } from 'vitest'
import { formatBRL, parseBRL, splitAmount, sumMoney } from './money'
import { addMonths, dateInMonth, monthDiff, monthLabel, parseMonthLabel, shiftDateMonths } from './months'
import { parseInstallment, planInstallments, planRecurring, stripInstallment } from './installments'
import { accountFromDescription, derivePersonName, shortDescription } from './naming'
import { coverageOf, summarize } from './summary'
import { partialPatch, settlePatch, togglePatch, unsettlePatch } from './entryOps'
import { buildChargeMessage, normalizePhone, whatsappUrl } from './whatsapp'

describe('money', () => {
  it('soma sem erro de ponto flutuante', () => {
    expect(sumMoney([0.1, 0.2])).toBe(0.3)
    expect(sumMoney([3352.3, -3352])).toBe(0.3)
  })
  it('formata em BRL', () => {
    expect(formatBRL(1234.5)).toMatch(/R\$\s1\.234,50/)
    expect(formatBRL(-400.05)).toMatch(/^−R\$\s400,05$/)
    expect(formatBRL(null)).toBe('—')
  })
  it('interpreta valores digitados', () => {
    expect(parseBRL('1.234,56')).toBe(1234.56)
    expect(parseBRL('1234,5')).toBe(1234.5)
    expect(parseBRL('12.50')).toBe(12.5)
    expect(parseBRL('1.234')).toBe(1234)
    expect(parseBRL('R$ 10')).toBe(10)
    expect(parseBRL('')).toBeNull()
    expect(parseBRL('abc')).toBeNull()
  })
  it('divide parcelas em centavos', () => {
    expect(splitAmount(600, 3)).toEqual([200, 200, 200])
    expect(splitAmount(100, 3)).toEqual([33.34, 33.33, 33.33])
  })
})

describe('months', () => {
  it('navega entre meses', () => {
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01')
    expect(addMonths('2026-01-01', -1)).toBe('2025-12-01')
    expect(monthDiff('2025-11-01', '2027-01-01')).toBe(14)
  })
  it('rótulos em pt-BR', () => {
    expect(monthLabel('2026-03-01')).toBe('Março 2026')
    expect(parseMonthLabel('Março 2026')).toBe('2026-03-01')
    expect(parseMonthLabel('dezembro de 2027')).toBe('2027-12-01')
    expect(parseMonthLabel('📊 Resumo Anual')).toBeNull()
  })
  it('datas no mês', () => {
    expect(dateInMonth('2027-02-01', 31)).toBe('2027-02-28')
    expect(shiftDateMonths('2026-01-31', 1)).toBe('2026-02-28')
  })
})

describe('parcelas', () => {
  it('detecta N/M', () => {
    expect(parseInstallment('Ryan - Parcelamento Negociado 2/3')).toEqual({ no: 2, total: 3 })
    expect(parseInstallment('Papai - (1/4)')).toEqual({ no: 1, total: 4 })
    expect(parseInstallment('Papai - Parcelamento Mercado Livre (6/8)')).toEqual({ no: 6, total: 8 })
    expect(parseInstallment('Ryan (99)')).toBeNull()
    expect(parseInstallment('Papai - Salário')).toBeNull()
  })
  it('remove N/M da descrição', () => {
    expect(stripInstallment('Papai - (1/4)')).toBe('Papai')
    expect(stripInstallment('Ryan - Parcelamento Negociado 2/3')).toBe('Ryan - Parcelamento Negociado')
    expect(stripInstallment('Parcelamento Papai (1/8)')).toBe('Parcelamento Papai')
  })
  it('Ryan - empréstimo R$ 600 em 3x ⇒ 200 em cada um dos 3 meses', () => {
    const plan = planInstallments({
      type: 'receita',
      description: 'Ryan - empréstimo',
      person_id: 'p1',
      account_id: null,
      amount: 600,
      amountIsTotal: true,
      count: 3,
      startMonth: '2027-01-01',
      due_date: null,
    })
    expect(plan.entries.map((e) => [e.month, e.amount, e.description])).toEqual([
      ['2027-01-01', 200, 'Ryan - empréstimo 1/3'],
      ['2027-02-01', 200, 'Ryan - empréstimo 2/3'],
      ['2027-03-01', 200, 'Ryan - empréstimo 3/3'],
    ])
    expect(new Set(plan.entries.map((e) => e.series_id)).size).toBe(1)
    expect(plan.series.end_month).toBe('2027-03-01')
  })
  it('recorrência até um mês final', () => {
    const plan = planRecurring({
      type: 'receita',
      description: 'Sidia - Salário',
      person_id: null,
      account_id: null,
      amount: 2000,
      startMonth: '2026-12-01',
      endMonth: '2027-03-01',
      due_date: '2026-12-05',
    })
    expect(plan.entries.map((e) => e.month)).toEqual(['2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01'])
    expect(plan.entries[3].due_date).toBe('2027-03-05')
  })
})

describe('nomes', () => {
  const known = ['Papai', 'Ryan', 'Mamãe', 'Sidia']
  it('pessoa pelo prefixo ou nome conhecido', () => {
    expect(derivePersonName('Papai - Mensalidade Faculdade', known)).toBe('Papai')
    expect(derivePersonName('Papai Salário', known)).toBe('Papai')
    expect(derivePersonName('Ryan (99)', known)).toBe('Ryan')
    expect(derivePersonName('Mamãe (NÃO COBRAR se sobrar)', known)).toBe('Mamãe')
    expect(derivePersonName('Tia Vasti', known)).toBe('Tia Vasti')
    expect(derivePersonName('Maua', known)).toBe('Maua')
  })
  it('sem pessoa', () => {
    expect(derivePersonName('Saldo em conta', known)).toBeNull()
    expect(derivePersonName('Parcelamento Papai (1/8)', known)).toBeNull()
  })
  it('conta a partir da despesa', () => {
    expect(accountFromDescription('Cartão 1 (total fatura)')).toEqual({ name: 'Cartão 1', kind: 'cartao' })
    expect(accountFromDescription('Empréstimo (parcela)')).toEqual({ name: 'Empréstimo', kind: 'emprestimo' })
    expect(accountFromDescription('Pagamentos mensais')).toEqual({ name: 'Pagamentos mensais', kind: 'outro' })
  })
})

describe('somatórios e status', () => {
  const r = (amount: number | null, status: 'pendente' | 'parcial' | 'concluido', settled = 0) => ({
    type: 'receita' as const,
    amount,
    status,
    settled_amount: status === 'concluido' ? (amount ?? 0) : settled,
  })
  const d = (amount: number | null, status: 'pendente' | 'parcial' | 'concluido', settled = 0) => ({
    ...r(amount, status, settled),
    type: 'despesa' as const,
  })

  it('em mãos, falta receber, falta pagar', () => {
    const t = summarize([r(1000, 'concluido'), r(500, 'parcial', 200), r(300, 'pendente'), r(null, 'pendente'), d(900, 'pendente'), d(400, 'concluido')])
    expect(t.receitaTotal).toBe(1800)
    expect(t.recebido).toBe(1200)
    expect(t.aReceber).toBe(600)
    expect(t.despesaTotal).toBe(1300)
    expect(t.pago).toBe(400)
    expect(t.aPagar).toBe(900)
    expect(t.emMaos).toBe(800)
    expect(t.saldoPrevisto).toBe(500)
    expect(t.nAReceber).toBe(3)
    expect(t.nAPagar).toBe(1)
    expect(t.nSemValor).toBe(1)
  })

  it('cobertura das faturas', () => {
    const t = summarize([r(1000, 'concluido'), d(1500, 'pendente')])
    expect(coverageOf(t)).toMatchObject({ disponivel: 1000, pendente: 1500, falta: 500, sobra: 0 })
    expect(coverageOf(t).ratio).toBeCloseTo(2 / 3)
  })

  it('marcar / desmarcar / parcial', () => {
    const e = { amount: 300, settled_amount: 0, status: 'pendente' as const }
    expect(settlePatch(e, '2026-12-17')).toEqual({ status: 'concluido', settled_amount: 300, settled_at: '2026-12-17' })
    expect(unsettlePatch()).toEqual({ status: 'pendente', settled_amount: 0, settled_at: null })
    expect(togglePatch({ ...e, status: 'concluido', settled_amount: 300 }, '2026-12-17').status).toBe('pendente')
    expect(partialPatch(e, 100, '2026-12-17')).toEqual({ status: 'parcial', settled_amount: 100, settled_at: '2026-12-17' })
    expect(partialPatch(e, 300, '2026-12-17').status).toBe('concluido')
    expect(partialPatch(e, 0, '2026-12-17').status).toBe('pendente')
  })
})

describe('whatsapp', () => {
  it('monta mensagem e link', () => {
    const msg = buildChargeMessage('Ryan', [
      { description: 'Ryan - Parcelamento Negociado 3/3', month: '2027-02-01', remaining: 380 },
      { description: 'Ryan - Empréstimo', month: '2026-12-01', remaining: 250 },
    ])
    expect(msg).toContain('Oi, Ryan!')
    expect(msg).toMatch(/Total: R\$\s630,00/)
    expect(normalizePhone('(91) 98888-7777')).toBe('5591988887777')
    expect(whatsappUrl('(91) 98888-7777', 'oi')).toBe('https://wa.me/5591988887777?text=oi')
  })
})

describe('descrição curta', () => {
  it('tira o nome do grupo', () => {
    expect(shortDescription('Ryan - Parcelamento Negociado 2/3', 'Ryan')).toBe('Parcelamento Negociado 2/3')
    expect(shortDescription('Cartão 1 (total fatura)', 'Cartão 1')).toBe('Total fatura')
    expect(shortDescription('Papai Salário', 'Papai')).toBe('Salário')
    expect(shortDescription('Ryan', 'Ryan')).toBe('Ryan')
    expect(shortDescription('Saldo em conta', 'Outras receitas')).toBe('Saldo em conta')
  })
})
