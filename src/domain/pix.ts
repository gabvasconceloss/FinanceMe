/** Chave Pix: reconhece o tipo para mostrar ao usuário e evitar erro de digitação */

export type PixKeyKind = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria'

export const PIX_KIND_LABEL: Record<PixKeyKind, string> = {
  cpf: 'CPF',
  cnpj: 'CNPJ',
  email: 'E-mail',
  telefone: 'Celular',
  aleatoria: 'Chave aleatória',
}

const digits = (s: string) => s.replace(/\D/g, '')

function validCpf(d: string): boolean {
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false
  const calc = (n: number) => {
    let sum = 0
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i)
    const r = (sum * 10) % 11
    return r === 10 ? 0 : r
  }
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10])
}

function validCnpj(d: string): boolean {
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false
  const calc = (n: number) => {
    const w = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    const sum = w.reduce((acc, wi, i) => acc + Number(d[i]) * wi, 0)
    const r = sum % 11
    return r < 2 ? 0 : 11 - r
  }
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13])
}

/** Tipo da chave, ou null se não parece uma chave Pix válida */
export function pixKeyKind(raw: string): PixKeyKind | null {
  const key = raw.trim()
  if (!key) return null
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) return 'aleatoria'
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) return 'email'
  const d = digits(key)
  if (/^[\d.\-/]+$/.test(key)) {
    if (validCpf(d)) return 'cpf'
    if (validCnpj(d)) return 'cnpj'
  }
  // celular: +55 DDD número, ou só DDD + número
  if (/^\+?[\d\s()-]+$/.test(key) && (d.length === 10 || d.length === 11 || (d.startsWith('55') && (d.length === 12 || d.length === 13))))
    return 'telefone'
  return null
}
