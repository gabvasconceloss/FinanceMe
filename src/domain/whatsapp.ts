import { formatBRL, sumMoney } from './money'
import { monthShort } from './months'
import type { MonthKey } from './types'

export interface ChargeItem {
  description: string
  month: MonthKey
  remaining: number
}

/** Mensagem de cobrança pronta (editável antes de enviar) */
export function buildChargeMessage(personName: string, items: ChargeItem[]): string {
  const total = sumMoney(items.map((i) => i.remaining))
  const firstName = personName.split(' ')[0]
  const lines = items.map((i) => `• ${i.description} (${monthShort(i.month)}): ${formatBRL(i.remaining)}`)
  return [
    `Oi, ${firstName}! Tudo bem?`,
    '',
    items.length === 1 ? 'Passando para lembrar do valor em aberto:' : 'Passando para lembrar dos valores em aberto:',
    ...lines,
    '',
    `*Total: ${formatBRL(total)}*`,
    '',
    'Pode me mandar quando der? Obrigado! 🙏',
  ].join('\n')
}

/** Normaliza para o formato do wa.me (só dígitos, com DDI 55 se faltar) */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null
  const digits = phone.replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 10 || digits.length === 11) return `55${digits}`
  return digits
}

export function whatsappUrl(phone: string | null | undefined, text: string): string {
  const p = normalizePhone(phone)
  const q = `text=${encodeURIComponent(text)}`
  return p ? `https://wa.me/${p}?${q}` : `https://wa.me/?${q}`
}
