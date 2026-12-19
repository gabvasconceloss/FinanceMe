import { fromCents, toCents } from './money'
import type { MonthKey, SummableEntry } from './types'

export interface Totals {
  /** soma de todas as receitas com valor definido */
  receitaTotal: number
  /** quanto das receitas já entrou */
  recebido: number
  /** receitas ainda por receber */
  aReceber: number
  despesaTotal: number
  pago: number
  aPagar: number
  /** receitaTotal − despesaTotal (o "SALDO" da planilha; usado no Resumo anual) */
  saldoPrevisto: number
  /** aReceber − aPagar: o que ainda vai entrar menos o que ainda vai sair (muda ao marcar itens) */
  saldoAberto: number
  /** recebido − pago: dinheiro que já está comigo */
  emMaos: number
  /** nº de receitas não concluídas */
  nAReceber: number
  /** nº de despesas não concluídas */
  nAPagar: number
  /** itens com valor ainda não definido */
  nSemValor: number
  nReceitas: number
  nDespesas: number
}

export const EMPTY_TOTALS: Totals = {
  receitaTotal: 0,
  recebido: 0,
  aReceber: 0,
  despesaTotal: 0,
  pago: 0,
  aPagar: 0,
  saldoPrevisto: 0,
  saldoAberto: 0,
  emMaos: 0,
  nAReceber: 0,
  nAPagar: 0,
  nSemValor: 0,
  nReceitas: 0,
  nDespesas: 0,
}

/** Quanto do item ainda falta (receber ou pagar). Concluído ⇒ 0. Sem valor ⇒ 0. */
export function remainingOf(e: SummableEntry): number {
  if (e.status === 'concluido' || e.amount == null) return 0
  return fromCents(Math.max(0, toCents(e.amount) - toCents(e.settled_amount)))
}

/** Quanto do item já foi liquidado (recebido ou pago) */
export function settledOf(e: SummableEntry): number {
  if (e.status === 'pendente') return 0
  return e.settled_amount ?? 0
}

export function summarize(entries: Iterable<SummableEntry>): Totals {
  let rt = 0,
    rr = 0,
    ra = 0,
    dt = 0,
    dp = 0,
    da = 0,
    nar = 0,
    nap = 0,
    nsv = 0,
    nr = 0,
    nd = 0
  for (const e of entries) {
    const amount = toCents(e.amount)
    const settled = toCents(settledOf(e))
    const remaining = toCents(remainingOf(e))
    const open = e.status !== 'concluido'
    if (e.amount == null) nsv++
    if (e.type === 'receita') {
      nr++
      rt += amount
      rr += settled
      ra += remaining
      if (open) nar++
    } else {
      nd++
      dt += amount
      dp += settled
      da += remaining
      if (open) nap++
    }
  }
  return {
    receitaTotal: fromCents(rt),
    recebido: fromCents(rr),
    aReceber: fromCents(ra),
    despesaTotal: fromCents(dt),
    pago: fromCents(dp),
    aPagar: fromCents(da),
    saldoPrevisto: fromCents(rt - dt),
    saldoAberto: fromCents(ra - da),
    emMaos: fromCents(rr - dp),
    nAReceber: nar,
    nAPagar: nap,
    nSemValor: nsv,
    nReceitas: nr,
    nDespesas: nd,
  }
}

export function summarizeByMonth<T extends SummableEntry & { month: MonthKey }>(entries: Iterable<T>): Map<MonthKey, Totals> {
  const groups = new Map<MonthKey, T[]>()
  for (const e of entries) {
    const list = groups.get(e.month)
    if (list) list.push(e)
    else groups.set(e.month, [e])
  }
  const out = new Map<MonthKey, Totals>()
  for (const key of [...groups.keys()].sort()) out.set(key, summarize(groups.get(key)!))
  return out
}

export function addTotals(a: Totals, b: Totals): Totals {
  const keys = Object.keys(EMPTY_TOTALS) as (keyof Totals)[]
  const out = { ...EMPTY_TOTALS }
  for (const k of keys) {
    out[k] = k.startsWith('n') ? a[k] + b[k] : fromCents(toCents(a[k]) + toCents(b[k]))
  }
  return out
}

export interface Coverage {
  /** dinheiro em mãos disponível para as faturas (nunca negativo) */
  disponivel: number
  /** total de faturas/despesas ainda pendentes */
  pendente: number
  /** quanto falta para cobrir tudo (0 se já cobre) */
  falta: number
  /** sobra depois de pagar tudo (0 se não cobre) */
  sobra: number
  /** 0..1 */
  ratio: number
}

/** "R$ X já recebidos de R$ Y em faturas pendentes — faltam R$ Z" */
export function coverageOf(t: Totals): Coverage {
  const disponivel = Math.max(0, t.emMaos)
  const pendente = t.aPagar
  const faltaC = Math.max(0, toCents(pendente) - toCents(disponivel))
  const sobraC = Math.max(0, toCents(disponivel) - toCents(pendente))
  const ratio = pendente <= 0 ? 1 : Math.min(1, disponivel / pendente)
  return { disponivel, pendente, falta: fromCents(faltaC), sobra: fromCents(sobraC), ratio }
}
