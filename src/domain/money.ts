/** Toda soma é feita em centavos (inteiros) para não acumular erro de ponto flutuante. */
export const toCents = (value: number | null | undefined): number =>
  value == null || Number.isNaN(value) ? 0 : Math.round(value * 100)

export const fromCents = (cents: number): number => Math.round(cents) / 100

export function sumMoney(values: Iterable<number | null | undefined>): number {
  let cents = 0
  for (const v of values) cents += toCents(v)
  return fromCents(cents)
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlNoSymbol = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const brlCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})

/** "R$ 1.234,56" — usa o sinal de menos tipográfico (−) para valores negativos */
export function formatBRL(value: number | null | undefined, opts: { signed?: boolean } = {}): string {
  if (value == null) return '—'
  const v = fromCents(toCents(value))
  const abs = brl.format(Math.abs(v))
  if (v < 0) return `−${abs}`
  if (opts.signed && v > 0) return `+${abs}`
  return abs
}

/** "1.234,56" sem símbolo */
export function formatNumberBR(value: number | null | undefined): string {
  if (value == null) return ''
  const v = fromCents(toCents(value))
  return (v < 0 ? '−' : '') + brlNoSymbol.format(Math.abs(v))
}

export function formatBRLCompact(value: number): string {
  return brlCompact.format(value)
}

/**
 * Interpreta texto digitado: "1.234,56", "1234,56", "1234.56", "R$ 10", "-5,5".
 * Retorna null para vazio/inválido.
 */
export function parseBRL(input: string | number | null | undefined): number | null {
  if (input == null) return null
  if (typeof input === 'number') return Number.isFinite(input) ? fromCents(toCents(input)) : null
  let s = input.trim().replace(/R\$\s?/i, '').replace(/\s/g, '').replace('−', '-')
  if (!s) return null
  const hasComma = s.includes(',')
  const hasDot = s.includes('.')
  if (hasComma && hasDot) {
    // o último separador é o decimal
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
  } else if (hasComma) {
    s = s.replace(',', '.')
  } else if (hasDot) {
    // "1.234" / "1.234.567" = milhar; "12.5" / "12.50" = decimal
    const parts = s.split('.')
    if (parts.length > 2 || parts[1].length === 3) s = s.replace(/\./g, '')
  }
  const n = Number(s)
  return Number.isFinite(n) ? fromCents(toCents(n)) : null
}

/** Divide um total em N parcelas em centavos; a diferença de arredondamento vai para as primeiras. */
export function splitAmount(total: number, n: number): number[] {
  const cents = toCents(total)
  const base = Math.trunc(cents / n)
  let rest = cents - base * n
  return Array.from({ length: n }, () => {
    const extra = rest > 0 ? 1 : 0
    rest -= extra
    return fromCents(base + extra)
  })
}
