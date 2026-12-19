import { useState } from 'react'
import { Navigate } from 'react-router'
import { Check, LoaderCircle, ShieldCheck, UserX, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useAuth } from '@/app/auth'
import { setMemberStatus } from '@/data/members'
import { pendingCount, useMembers } from '@/data/useMembers'
import { sortMembers, STATUS_LABEL, type Member, type MemberStatus } from '@/domain/access'
import { formatDateBR } from '@/domain/months'
import { friendlyError } from '@/lib/firebase'
import { cn } from '@/lib/utils'

const BADGE: Record<MemberStatus, string> = {
  pending: 'bg-warning-soft text-warning-strong',
  approved: 'bg-income-soft text-income-strong',
  blocked: 'bg-muted text-muted-foreground',
}

/** Administração: liberar, recusar ou tirar o acesso de contas */
export default function UsersPage() {
  const { isAdmin } = useAuth()
  const { list, error } = useMembers(isAdmin)
  const [busy, setBusy] = useState<string | null>(null)
  const [revoke, setRevoke] = useState<Member | null>(null)

  if (!isAdmin) return <Navigate to="/ajustes" replace />

  async function change(m: Member, status: MemberStatus, done: string) {
    setBusy(m.uid)
    try {
      await setMemberStatus(m.uid, status)
      toast.success(done)
    } catch (e) {
      toast.error(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  const sorted = list ? sortMembers(list) : null
  const pending = pendingCount(list)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usuários"
        back={{ to: '/ajustes', label: 'Ajustes' }}
        subtitle={
          sorted
            ? pending
              ? `${pending} ${pending === 1 ? 'pedido aguardando' : 'pedidos aguardando'} liberação`
              : 'Nenhum pedido aguardando'
            : undefined
        }
      />

      <p className="rounded-2xl bg-brand-soft px-4 py-3 text-sm text-brand-strong">
        Cada pessoa liberada usa o FinanceMe com os próprios dados. Você libera o acesso, mas não vê as finanças de
        ninguém.
      </p>

      {error ? (
        <ErrorState error={error} />
      ) : !sorted ? (
        <ListSkeleton rows={3} />
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={<Users className="size-6" aria-hidden />}
          title="Ninguém pediu acesso ainda"
          description="Quando alguém criar conta na tela de entrada, o pedido aparece aqui."
        />
      ) : (
        <ul className="space-y-2">
          {sorted.map((m) => (
            <li key={m.uid} className="rounded-2xl border bg-card p-4 shadow-soft">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{m.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{m.email}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Pediu em {m.created_at ? formatDateBR(m.created_at.slice(0, 10)) : '—'}
                    {m.reviewed_at && m.status !== 'pending' && ` · revisado em ${formatDateBR(m.reviewed_at.slice(0, 10))}`}
                  </p>
                </div>
                <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-medium', BADGE[m.status])}>
                  {STATUS_LABEL[m.status]}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {busy === m.uid ? (
                  <span className="inline-flex h-9 items-center gap-2 text-sm text-muted-foreground">
                    <LoaderCircle className="size-4 animate-spin" aria-hidden /> Salvando…
                  </span>
                ) : m.status === 'pending' ? (
                  <>
                    <Button size="sm" onClick={() => void change(m, 'approved', `${m.name} liberado(a)`)}>
                      <Check aria-hidden /> Liberar acesso
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void change(m, 'blocked', 'Pedido recusado')}>
                      <X aria-hidden /> Recusar
                    </Button>
                  </>
                ) : m.status === 'approved' ? (
                  <Button size="sm" variant="outline" onClick={() => setRevoke(m)}>
                    <UserX aria-hidden /> Tirar acesso
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => void change(m, 'approved', `${m.name} liberado(a)`)}>
                    <ShieldCheck aria-hidden /> Liberar mesmo assim
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={!!revoke} onOpenChange={(o) => !o && setRevoke(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tirar o acesso de {revoke?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A pessoa deixa de conseguir abrir o app na hora. Os dados dela continuam guardados e voltam se você
              liberar de novo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => revoke && void change(revoke, 'blocked', 'Acesso removido')}
            >
              Tirar acesso
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
