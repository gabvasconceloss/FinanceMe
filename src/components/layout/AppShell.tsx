import { Suspense, useEffect, useMemo, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { motion } from 'motion/react'
import { Plus, WifiOff } from 'lucide-react'
import { NAV_ITEMS } from './nav'
import { Wordmark } from '@/components/brand/Logo'
import { useUI } from '@/app/ui'
import { useAuth } from '@/app/auth'
import { useOnline } from '@/hooks/useOnline'
import { cn } from '@/lib/utils'
import { PageSkeleton } from '@/components/common/States'
import { QuickAddSheet } from '@/components/entries/QuickAddSheet'
import { useAccountsMap, useEnsureRecurring, useEntries } from '@/data/hooks'
import { billAlerts } from '@/domain/bills'
import { todayISO } from '@/domain/months'
import { pendingCount, useMembers } from '@/data/useMembers'

/** telas com layout largo no computador (duas colunas / gráficos); as demais ficam numa coluna de leitura */
const WIDE_ROUTES = new Set(['/', '/resumo'])

export function AppShell({ children }: { children?: ReactNode }) {
  useEnsureRecurring()
  const { pathname } = useLocation()
  const wide = WIDE_ROUTES.has(pathname)
  // administrador: avisa no menu quando há pedidos de acesso esperando
  const { isAdmin } = useAuth()
  const members = pendingCount(useMembers(isAdmin).list)
  const due = useDueCount()
  const badges: Badges = { '/': due, '/ajustes': members }
  return (
    <div className="min-h-dvh md:pl-64">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Pular para o conteúdo
      </a>
      <Sidebar badges={badges} />
      <main id="conteudo" tabIndex={-1} className={cn('mx-auto w-full px-4 pt-safe pb-36 focus:outline-none sm:px-6 md:px-10 md:pb-16', wide ? 'max-w-6xl' : 'max-w-3xl')}
      >
        <OfflineBanner />
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <Fab />
      <BottomNav badges={badges} />
      <QuickAddSheet />
      {children}
    </div>
  )
}

/** bolinha com o número de pedidos de acesso, no item Ajustes */
function PendingDot({ count, className }: { count: number; className?: string }) {
  if (!count) return null
  return (
    <span
      className={cn(
        'flex h-4 min-w-4 items-center justify-center rounded-full bg-warning px-1 text-[10px] leading-none font-bold text-neutral-950 tabular',
        className,
      )}
    >
      {count}
    </span>
  )
}

type Badges = Partial<Record<string, number>>

/** Contas atrasadas ou vencendo: vira número no menu Mês e no ícone do app instalado */
function useDueCount() {
  const { data: entries } = useEntries()
  const accounts = useAccountsMap()
  const today = todayISO()
  const count = useMemo(() => billAlerts(entries ?? [], accounts, today).length, [entries, accounts, today])
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
    if (count) nav.setAppBadge?.(count).catch(() => {})
    else nav.clearAppBadge?.().catch(() => {})
  }, [count])
  return count
}

const BADGE_TEXT: Record<string, [string, string]> = {
  '/': ['conta vencendo ou atrasada', 'contas vencendo ou atrasadas'],
  '/ajustes': ['pedido de acesso', 'pedidos de acesso'],
}
function navLabel(label: string, to: string, badges: Badges) {
  const n = badges[to]
  if (!n || !BADGE_TEXT[to]) return undefined
  return `${label}, ${n} ${BADGE_TEXT[to][n === 1 ? 0 : 1]}`
}

function Sidebar({ badges }: { badges: Badges }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-card px-4 py-6 md:flex">
      <div className="px-2">
        <Wordmark />
      </div>
      <nav aria-label="Principal" className="mt-8 flex flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            aria-label={navLabel(item.label, item.to, badges)}
            className={({ isActive }) =>
              cn(
                'relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
                isActive && 'text-brand-strong hover:bg-transparent hover:text-brand-strong',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute inset-0 rounded-xl bg-brand-soft"
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                  />
                )}
                <item.icon className="relative size-[18px]" aria-hidden />
                <span className="relative flex-1">{item.label}</span>
                <PendingDot count={badges[item.to] ?? 0} className="relative" />
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

function BottomNav({ badges }: { badges: Badges }) {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/85 pb-safe backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              aria-label={navLabel(item.label, item.to, badges)}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors',
                  isActive && 'text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative flex h-7 w-12 items-center justify-center">
                    {isActive && (
                      <motion.span
                        layoutId="bottom-active"
                        className="absolute inset-0 rounded-full bg-brand-soft"
                        transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                      />
                    )}
                    <item.icon
                      className={cn('relative size-5', isActive && 'text-brand-strong')}
                      strokeWidth={isActive ? 2.25 : 1.75}
                      aria-hidden
                    />
                    <PendingDot count={badges[item.to] ?? 0} className="absolute -top-1 right-1" />
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Fab() {
  const { openQuickAdd } = useUI()
  return (
    <motion.button
      type="button"
      onClick={() => openQuickAdd()}
      aria-label="Novo lançamento"
      whileTap={{ scale: 0.92 }}
      className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-40 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lift md:right-8 md:bottom-8"
    >
      <Plus className="size-6" strokeWidth={2.25} aria-hidden />
    </motion.button>
  )
}

function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div
      role="status"
      className="sticky top-2 z-20 mx-auto mt-3 flex w-fit items-center gap-2 rounded-full border border-warning/40 bg-warning-soft px-4 py-2 text-xs font-medium text-warning-strong shadow-soft"
    >
      <WifiOff className="size-3.5" aria-hidden />
      Sem internet — o que você mudar fica salvo e sobe quando a conexão voltar
    </div>
  )
}
