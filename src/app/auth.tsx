import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth'
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore'
import { auth, db } from '@/lib/firebase'
import { stopLiveCollections } from '@/data/api'
import { requestAccess, watchMyMember } from '@/data/members'
import { isAdminEmail, resolveAccess, type Access } from '@/domain/access'
import { clearPersistedCache, queryClient } from './query'

interface AuthCtx {
  user: User | null
  loading: boolean
  /** liberação da conta: só 'admin' e 'approved' entram no app */
  access: Access
  accessError: unknown
  isAdmin: boolean
  retryAccess: () => void
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => auth.currentUser)
  const [loading, setLoading] = useState(true)

  useEffect(
    () =>
      // a sessão fica no IndexedDB: funciona offline
      onAuthStateChanged(auth, (u) => {
        setUser(u)
        setLoading(false)
      }),
    [],
  )

  // acesso calculado por usuário (a chave muda a cada login ou nova tentativa)
  const [retry, setRetry] = useState(0)
  const key = user ? `${user.uid}:${retry}` : ''
  const [checked, setChecked] = useState<{ key: string; access: Access; error?: unknown }>({ key: '', access: 'checking' })

  useEffect(() => {
    if (!user) return
    let cancelled = false
    let unsub = () => {}
    const set = (access: Access, error?: unknown) => {
      if (!cancelled) setChecked({ key, access, error })
    }
    void isAdminEmail(user.email).then((admin) => {
      if (cancelled) return
      if (admin) return set('admin')
      let requested = false
      unsub = watchMyMember(user.uid, {
        change: (m) => set(resolveAccess(false, m?.status)),
        missing: () => {
          // sem pedido ainda (cadastro novo ou conta criada no console): pede acesso
          set('pending')
          if (requested) return
          requested = true
          requestAccess(user).catch((e) => set('error', e))
        },
        error: (e) => set('error', e),
      })
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [user, key])

  const current = checked.key === key ? checked : { access: 'checking' as Access, error: undefined }
  const retryAccess = useCallback(() => setRetry((n) => n + 1), [])

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      loading,
      access: current.access,
      accessError: current.error,
      isAdmin: current.access === 'admin',
      retryAccess,
      signOut: async () => {
        stopLiveCollections()
        await fbSignOut(auth)
        queryClient.clear()
        await clearPersistedCache()
        // apaga também a cópia local do Firestore neste aparelho
        try {
          await terminate(db)
          await clearIndexedDbPersistence(db)
        } catch {
          /* outra aba aberta: a cópia local some no próximo login */
        }
        window.location.assign('/')
      },
    }),
    [user, loading, current.access, current.error, retryAccess],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}
