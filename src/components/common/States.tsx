import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { friendlyError } from '@/lib/firebase'
import { cn } from '@/lib/utils'

export function PageSkeleton() {
  return (
    <div className="space-y-4 py-6" aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-8 w-40 rounded-xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-16 w-full rounded-2xl" />
      <Skeleton className="h-16 w-full rounded-2xl" />
    </div>
  )
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-2xl" />
      ))}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-8 text-center',
        className,
      )}
    >
      {icon && <div className="mb-1 text-muted-foreground">{icon}</div>}
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-xs text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-2xl border border-expense/30 bg-expense-soft px-6 py-8 text-center"
    >
      <TriangleAlert className="size-6 text-expense-strong" aria-hidden />
      <p className="text-sm font-medium text-expense-strong">Não foi possível carregar</p>
      <p className="max-w-xs text-sm text-muted-foreground">{friendlyError(error)}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden /> Tentar de novo
        </Button>
      )}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  /** tela interna: mostra "‹ Anterior" acima do título */
  back?: { to: string; label: string }
  className?: string
}) {
  return (
    <header className={cn('flex items-end justify-between gap-3 pb-4', back ? 'pt-3 md:pt-6' : 'pt-6 md:pt-10', className)}>
      <div className="min-w-0">
        {back && (
          <Link
            to={back.to}
            className="-ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-sm font-medium text-brand hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ChevronLeft className="size-5" aria-hidden />
            <span>
              <span className="sr-only">Voltar para </span>
              {back.label}
            </span>
          </Link>
        )}
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
