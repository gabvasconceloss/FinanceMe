import type { AccountKind } from './types'
import { stripInstallment } from './installments'

/** Ordem categórica fixa, validada para daltonismo (skill dataviz). Cor segue a pessoa. */
export const PERSON_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']

export const ACCOUNT_COLORS = ['#6a4ce2', '#257de0', '#f47230', '#00b894', '#ee7fac', '#f2a600']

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

/** Nome do tipo de conta para mostrar na tela */
export const ACCOUNT_KIND_LABEL: Record<AccountKind, string> = { cartao: 'Cartão', emprestimo: 'Empréstimo', outro: 'Conta' }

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

/**
 * Descrição curta dentro de um grupo: tira o nome do grupo do começo.
 * "Ryan - Parcelamento 2/3" em "Ryan" → "Parcelamento 2/3";
 * "Cartão 1 (total fatura)" em "Cartão 1" → "Total fatura".
 */
export function shortDescription(description: string, groupLabel: string | null | undefined): string {
  if (!groupLabel) return description
  const d = description.trim()
  if (!norm(d).startsWith(norm(groupLabel))) return d
  const rest = d
    .slice(groupLabel.length)
    .replace(/^\s*[-–—:]\s*/, '')
    .replace(/^\s*\((.*)\)\s*$/, '$1')
    .trim()
  if (!rest) return d
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

/** Cor de texto legível sobre um fundo (para iniciais no avatar) */
export function inkOn(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const lum = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
  return lum > 0.3 ? '#161b22' : '#ffffff'
}
