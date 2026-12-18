import { describe, expect, it } from 'vitest'
import { canUseApp, isAdminEmail, resolveAccess, sortMembers, type Member } from './access'

describe('acesso', () => {
  it('reconhece o administrador pelo e-mail, sem diferenciar maiúsculas', async () => {
    expect(await isAdminEmail('gabrivasc2411@gmail.com')).toBe(true)
    expect(await isAdminEmail(' GabriVasc2411@Gmail.com ')).toBe(true)
    expect(await isAdminEmail('outra.pessoa@gmail.com')).toBe(false)
    expect(await isAdminEmail(null)).toBe(false)
  })

  it('só libera o app para admin ou conta aprovada', () => {
    expect(resolveAccess(true, null)).toBe('admin')
    expect(resolveAccess(false, 'approved')).toBe('approved')
    expect(resolveAccess(false, 'blocked')).toBe('blocked')
    expect(resolveAccess(false, 'pending')).toBe('pending')
    expect(resolveAccess(false, null)).toBe('pending')
    expect(canUseApp('approved') && canUseApp('admin')).toBe(true)
    expect(canUseApp('pending') || canUseApp('blocked') || canUseApp('checking') || canUseApp('error')).toBe(false)
  })

  it('lista pedidos novos primeiro', () => {
    const m = (uid: string, status: Member['status'], name: string, created_at: string): Member => ({
      uid, status, name, created_at, email: `${uid}@x.com`, reviewed_at: null,
    })
    const sorted = sortMembers([
      m('a', 'approved', 'Bia', '2026-01-01'),
      m('b', 'pending', 'Caio', '2026-01-02'),
      m('c', 'blocked', 'Ana', '2026-01-03'),
      m('d', 'pending', 'Duda', '2026-01-05'),
      m('e', 'approved', 'Ana', '2026-01-04'),
    ])
    expect(sorted.map((x) => x.uid)).toEqual(['d', 'b', 'e', 'a', 'c'])
  })
})
