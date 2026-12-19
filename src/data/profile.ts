import { useEffect, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { auth, db } from '@/lib/firebase'

/** Preferências do usuário que valem em todos os aparelhos: users/{uid}/settings/profile */
export interface Profile {
  pix_key: string | null
  pix_holder: string | null
}

const EMPTY: Profile = { pix_key: null, pix_holder: null }

function profileRef() {
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Sessão expirada. Entre novamente.')
  return doc(db, 'users', uid, 'settings', 'profile')
}

export function useProfile(): { profile: Profile; loading: boolean } {
  const [state, setState] = useState<{ profile: Profile; loading: boolean }>({ profile: EMPTY, loading: true })
  useEffect(
    () =>
      onSnapshot(
        profileRef(),
        (snap) => {
          const d = snap.data()
          setState({ profile: { pix_key: d?.pix_key ?? null, pix_holder: d?.pix_holder ?? null }, loading: false })
        },
        () => setState({ profile: EMPTY, loading: false }),
      ),
    [],
  )
  return state
}

export async function saveProfile(p: Profile) {
  await setDoc(profileRef(), { ...p, updated_at: new Date().toISOString() })
}
