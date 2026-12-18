import { Clock, LogOut, RefreshCw, ShieldX, TriangleAlert, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { LogoMark } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/app/auth'
import { friendlyError } from '@/lib/firebase'
import { cn } from '@/lib/utils'

const CONTENT: Record<'pending' | 'blocked' | 'error', { icon: LucideIcon; tone: string; title: string; text: string }> = {
  pending: {
    icon: Clock,
    tone: 'bg-warning-soft text-warning-strong',
    title: 'Aguardando liberação',
    text: 'Sua conta foi criada. Agora o administrador precisa liberar o seu acesso — esta tela abre o app sozinha assim que isso acontecer.',
  },
  blocked: {
    icon: ShieldX,
    tone: 'bg-expense-soft text-expense-strong',
    title: 'Acesso não liberado',
    text: 'O administrador não liberou o acesso desta conta. Se achar que é engano, fale com ele.',
  },
  error: {
    icon: TriangleAlert,
    tone: 'bg-expense-soft text-expense-strong',
    title: 'Não deu para verificar seu acesso',
    text: '',
  },
}

/** Tela para contas que ainda não podem usar o app */
export default function AccessPage({ state }: { state: 'pending' | 'blocked' | 'error' }) {
  const { user, signOut, accessError, retryAccess } = useAuth()
  const c = CONTENT[state]
  const text = state === 'error' ? friendlyError(accessError) : c.text

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-48 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-brand/15 blur-3xl" />
      </div>
      <motion.main
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="relative w-full max-w-sm text-center"
      >
        <LogoMark className="mx-auto size-16 rounded-[1.1rem] shadow-lift" />
        <div className="mt-8 rounded-2xl border bg-card p-6 shadow-soft">
          <span className={cn('mx-auto flex size-12 items-center justify-center rounded-full', c.tone)}>
            <c.icon className="size-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">{c.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground" role={state === 'error' ? 'alert' : 'status'}>
            {text}
          </p>
          {user?.email && (
            <p className="mt-4 truncate rounded-xl bg-muted px-3 py-2 text-sm">
              <span className="text-muted-foreground">Conta: </span>
              {user.email}
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2">
            {state === 'error' && (
              <Button onClick={retryAccess}>
                <RefreshCw aria-hidden /> Tentar de novo
              </Button>
            )}
            <Button variant="outline" onClick={() => void signOut()}>
              <LogOut aria-hidden /> Sair
            </Button>
          </div>
        </div>
      </motion.main>
    </div>
  )
}
