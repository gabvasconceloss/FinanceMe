/**
 * Controle de acesso: contas novas nascem "aguardando liberação" e só o
 * administrador libera. A proteção de verdade está no firestore.rules; aqui é
 * só o que a interface precisa saber para mostrar a tela certa.
 */

export type MemberStatus = 'pending' | 'approved' | 'blocked'

export interface Member {
  uid: string
  email: string
  name: string
  status: MemberStatus
  created_at: string
  reviewed_at: string | null
}

/** O que a tela deve fazer com quem está logado */
export type Access = 'checking' | 'admin' | 'approved' | 'pending' | 'blocked' | 'error'

/**
 * SHA-256 do e-mail do administrador (minúsculo). Fica como hash para o e-mail
 * não aparecer em texto no site público; a regra do Firestore tem o e-mail real.
 */
export const ADMIN_EMAIL_SHA256 = '8445527335fcb6fa0b8c511ce332b9a5a66148b9770956bd07016961dda90f59'

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function isAdminEmail(email: string | null | undefined): Promise<boolean> {
  if (!email) return false
  return (await sha256Hex(email.trim().toLowerCase())) === ADMIN_EMAIL_SHA256
}

/** Decide o acesso a partir do pedido gravado em members/{uid} */
export function resolveAccess(admin: boolean, status: MemberStatus | null | undefined): Access {
  if (admin) return 'admin'
  if (status === 'approved') return 'approved'
  if (status === 'blocked') return 'blocked'
  return 'pending'
}

export const canUseApp = (a: Access) => a === 'admin' || a === 'approved'

export const STATUS_LABEL: Record<MemberStatus, string> = {
  pending: 'Aguardando',
  approved: 'Com acesso',
  blocked: 'Recusado',
}

/** Ordem da lista do administrador: pedidos novos primeiro, depois por nome */
export function sortMembers(list: Member[]): Member[] {
  const rank: Record<MemberStatus, number> = { pending: 0, approved: 1, blocked: 2 }
  return [...list].sort(
    (a, b) =>
      rank[a.status] - rank[b.status] ||
      (a.status === 'pending' ? b.created_at.localeCompare(a.created_at) : a.name.localeCompare(b.name, 'pt-BR')),
  )
}
