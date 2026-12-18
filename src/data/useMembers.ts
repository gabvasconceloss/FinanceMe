import { useEffect, useState } from 'react'
import { watchMembers } from './members'
import type { Member } from '@/domain/access'

interface MembersState {
  list: Member[] | null
  error: unknown
}

/** Pedidos de acesso em tempo real (só para o administrador) */
export function useMembers(enabled: boolean): MembersState {
  const [state, setState] = useState<MembersState>({ list: null, error: null })
  useEffect(() => {
    if (!enabled) return
    return watchMembers(
      (list) => setState({ list, error: null }),
      (error) => setState({ list: null, error }),
    )
  }, [enabled])
  return enabled ? state : { list: null, error: null }
}

export const pendingCount = (list: Member[] | null) => list?.filter((m) => m.status === 'pending').length ?? 0
