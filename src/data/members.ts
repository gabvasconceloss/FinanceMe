import { collection, doc, onSnapshot, setDoc, updateDoc, type DocumentData } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Member, MemberStatus } from '@/domain/access'

/**
 * Pedidos de acesso: members/{uid}
 * O próprio usuário cria o seu (sempre 'pending'); só o administrador muda o status.
 */

const memberRef = (uid: string) => doc(db, 'members', uid)

function normalizeMember(uid: string, d: DocumentData): Member {
  return {
    uid,
    email: d.email ?? '',
    name: d.name ?? '',
    status: d.status ?? 'pending',
    created_at: d.created_at ?? '',
    reviewed_at: d.reviewed_at ?? null,
  }
}

/** Nome digitado no cadastro, guardado até o pedido de acesso ser gravado */
const SIGNUP_NAME_KEY = 'financeme:signup-name'
export const rememberSignupName = (name: string) => sessionStorage.setItem(SIGNUP_NAME_KEY, name)
export const forgetSignupName = () => sessionStorage.removeItem(SIGNUP_NAME_KEY)
function takeSignupName(): string | null {
  const n = sessionStorage.getItem(SIGNUP_NAME_KEY)
  sessionStorage.removeItem(SIGNUP_NAME_KEY)
  return n
}

export async function requestAccess(user: { uid: string; email: string | null; displayName: string | null }) {
  const name = (takeSignupName() || user.displayName || user.email?.split('@')[0] || 'Sem nome').trim().slice(0, 80)
  await setDoc(memberRef(user.uid), {
    email: user.email ?? '',
    name,
    status: 'pending',
    created_at: new Date().toISOString(),
  })
}

/**
 * Acompanha o próprio pedido. `onMissing` é chamado quando o servidor confirma
 * que ainda não existe pedido (conta criada no console ou cadastro interrompido).
 */
export function watchMyMember(
  uid: string,
  on: { change: (m: Member | null) => void; missing: () => void; error: (e: unknown) => void },
) {
  return onSnapshot(
    memberRef(uid),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.exists()) on.change(normalizeMember(snap.id, snap.data()))
      else if (!snap.metadata.fromCache) on.missing()
    },
    on.error,
  )
}

/** Lista de todos os pedidos (só o administrador consegue ler) */
export function watchMembers(on: (list: Member[]) => void, onError: (e: unknown) => void) {
  return onSnapshot(
    collection(db, 'members'),
    (snap) => on(snap.docs.map((d) => normalizeMember(d.id, d.data()))),
    onError,
  )
}

export async function setMemberStatus(uid: string, status: MemberStatus) {
  await updateDoc(memberRef(uid), { status, reviewed_at: new Date().toISOString() })
}
