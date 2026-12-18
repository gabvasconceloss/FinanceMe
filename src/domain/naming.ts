import type { AccountKind } from './types'
import { stripInstallment } from './installments'

export const PERSON_COLORS = [
  '#0f9d74',
  '#3f7fd9',
  '#8b5cf6',
  '#d97757',
  '#c99a12',
  '#0e9aa7',
  '#d9468f',
  '#5f7389',
  '#6aa222',
  '#e07a2f',
  '#2563a8',
  '#9d4edd',
]

export const ACCOUNT_COLORS = ['#5b5fd6', '#0b8fc2', '#d0613f', '#7a6a58', '#b5862a', '#4d7c5b']

export function pickColor(palette: string[], index: number): string {
  return palette[((index % palette.length) + palette.length) % palette.length]
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

export const sameName = (a: string, b: string) => norm(a) === norm(b)
export const nameKey = norm

/** Primeiras palavras que nunca são nome de pessoa */
const NOT_PERSON = new Set([
  'parcelamento',
  'parcela',
  'saldo',
  'cartao',
  'emprestimo',
  'pagamento',
  'pagamentos',
  'fatura',
  'conta',
  'contas',
  'total',
  'aluguel',
  'salario',
  'mercado',
  'compra',
])

/** "Papai - Salário" → "Papai" */
export function personPrefix(description: string): string | null {
  const idx = description.indexOf(' - ')
  if (idx <= 0) return null
  const p = description.slice(0, idx).trim()
  return p || null
}

/**
 * Descobre de quem é uma receita a partir da descrição.
 * 1. prefixo antes de " - "
 * 2. começa com o nome de alguém já conhecido ("Papai Salário", "Ryan (99)")
 * 3. a descrição inteira é um nome curto ("Maua", "Tia Vasti")
 */
export function derivePersonName(description: string, known: Iterable<string> = []): string | null {
  const prefix = personPrefix(description)
  if (prefix) return prefix

  const s = description
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) return null
  const ns = norm(s)

  const names = [...known].sort((a, b) => b.length - a.length)
  for (const name of names) {
    const nn = norm(name)
    if (ns === nn || ns.startsWith(nn + ' ')) return name
  }

  const words = s.split(' ')
  if (
    words.length <= 2 &&
    !/\d/.test(s) &&
    words.every((w) => /^\p{Lu}/u.test(w)) &&
    !NOT_PERSON.has(norm(words[0]))
  ) {
    return s
  }
  return null
}

/** "Cartão 1 (total fatura)" → { name: "Cartão 1", kind: "cartao" } */
export function accountFromDescription(description: string): { name: string; kind: AccountKind } {
  const name =
    stripInstallment(description)
      .replace(/\s*\([^)]*\)\s*$/, '')
      .trim() || description.trim()
  return { name, kind: accountKind(name) }
}

export function accountKind(name: string): AccountKind {
  const n = norm(name)
  if (/cartao|fatura|nubank|credito/.test(n)) return 'cartao'
  if (/emprestimo|financiamento/.test(n)) return 'emprestimo'
  return 'outro'
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? '?'
  const second = parts.length > 1 ? parts[parts.length - 1][0] : (parts[0]?.[1] ?? '')
  return (first + second).toUpperCase()
}
