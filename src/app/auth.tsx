import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth'
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore'
import { auth, db } from '@/lib/firebase'
import { stopLiveCollections } from '@/data/api'
import { clearPersistedCache, queryClient } from './query'

interface AuthCtx {
  user: User | null
  loading: boolean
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

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      loading,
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
    [user, loading],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}
