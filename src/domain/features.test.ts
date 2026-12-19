import { describe, expect, it } from 'vitest'
import { pixKeyKind } from './pix'
import { buildChargeMessage } from './whatsapp'
import { accountsMissingDueDay, billAlerts, requiresDueDay } from './bills'
import type { Account, Entry } from './types'

describe('chave Pix', () => {
  it('reconhece os tipos de chave', () => {
    expect(pixKeyKind('529.982.247-25')).toBe('cpf')
    expect(pixKeyKind('52998224725')).toBe('cpf')
    expect(pixKeyKind('11.222.333/0001-81')).toBe('cnpj')
    expect(pixKeyKind('fulano@gmail.com')).toBe('email')
    expect(pixKeyKind('+55 91 98888-7777')).toBe('telefone')
    expect(pixKeyKind('(91) 98888-7777')).toBe('telefone')
    expect(pixKeyKind('123e4567-e89b-12d3-a456-426614174000')).toBe('aleatoria')
  })
  it('recusa o que não é chave', () => {
    expect(pixKeyKind('')).toBeNull()
    expect(pixKeyKind('abc')).toBeNull()
    expect(pixKeyKind('123')).toBeNull()
  })
})

describe('mensagem de cobrança com Pix', () => {
  const items = [{ description: 'Almoço', month: '2026-12-01', remaining: 50 }]
  it('põe a chave sozinha numa linha, com o titular', () => {
    const msg = buildChargeMessage('Maria Souza', items, { key: ' fulano@gmail.com ', holder: 'Gabriel V' })
    const lines = msg.split('\n')
    expect(lines).toContain('fulano@gmail.com')
    expect(lines).toContain('(em nome de Gabriel V)')
    expect(msg).toContain('Pode mandar no Pix')
  })
  it('sem chave, mantém a mensagem de antes', () => {
    expect(buildChargeMessage('Maria', items)).toContain('Pode me mandar quando der?')
    expect(buildChargeMessage('Maria', items, { key: '  ' })).not.toContain('Pix')
  })
})

describe('vencimentos', () => {
  const acc = (id: string, kind: Account['kind'], due_day: number | null, archived = false): Account => ({
    id, name: id, kind, due_day, color: '#000000', archived,
  })
  const entry = (p: Partial<Entry>): Entry => ({
    id: Math.random().toString(36), type: 'despesa', month: '2026-12-01', description: 'x', person_id: null,
    account_id: null, amount: 100, status: 'pendente', settled_amount: 0, settled_at: null, due_date: null,
    series_id: null, installment_no: null, installment_total: null, notes: null, sort_order: 0, ...p,
  })

  it('cartão e empréstimo exigem dia de vencimento', () => {
    expect(requiresDueDay('cartao') && requiresDueDay('emprestimo')).toBe(true)
    expect(requiresDueDay('outro')).toBe(false)
    const list = [acc('a', 'cartao', null), acc('b', 'cartao', 10), acc('c', 'outro', null), acc('d', 'emprestimo', null, true)]
    expect(accountsMissingDueDay(list).map((a) => a.id)).toEqual(['a'])
  })

  it('alerta atrasadas e vencendo, da mais urgente para a menos', () => {
    const accounts = new Map([['card', acc('card', 'cartao', 20)]])
    const today = '2026-12-18'
    const list = [
      entry({ id: 'soon', account_id: 'card' }), // vence 20/12: em 2 dias
      entry({ id: 'late', due_date: '2026-12-10' }), // 8 dias atrasada
      entry({ id: 'paid', due_date: '2026-12-10', status: 'concluido' }),
      entry({ id: 'far', due_date: '2026-12-31' }),
      entry({ id: 'old', due_date: '2026-08-01' }), // atraso antigo demais
      entry({ id: 'income', type: 'receita', due_date: '2026-12-10' }),
    ]
    expect(billAlerts(list, accounts, today).map((a) => a.entry.id)).toEqual(['late', 'soon'])
  })
})

describe('saldo previsto do mês (falta receber − falta pagar)', () => {
  const e = (type: 'receita' | 'despesa', amount: number, status: 'pendente' | 'concluido' = 'pendente') => ({
    type, amount, status, settled_amount: status === 'concluido' ? amount : 0,
  })
  it('segue o exemplo: recebe 100 e 200, paga 200', async () => {
    const { summarize } = await import('./summary')
    expect(summarize([e('receita', 100), e('receita', 200), e('despesa', 200)]).saldoAberto).toBe(100)
    // marcou que recebeu os 100, não marcou o pagamento: 200 − 200
    expect(summarize([e('receita', 100, 'concluido'), e('receita', 200), e('despesa', 200)]).saldoAberto).toBe(0)
    // marcou o pagamento também: 200 − 0
    expect(summarize([e('receita', 100, 'concluido'), e('receita', 200), e('despesa', 200, 'concluido')]).saldoAberto).toBe(200)
  })
  it('o saldo da planilha (Resumo) continua receitas − despesas', async () => {
    const { summarize } = await import('./summary')
    expect(summarize([e('receita', 100, 'concluido'), e('receita', 200), e('despesa', 200)]).saldoPrevisto).toBe(100)
  })
  it('valor pago corrigido para 0 volta para pendente', async () => {
    const { partialPatch } = await import('./entryOps')
    expect(partialPatch({ amount: 300, settled_amount: 300, status: 'concluido' }, 0, '2026-12-19')).toEqual({
      status: 'pendente', settled_amount: 0, settled_at: null,
    })
  })
})
