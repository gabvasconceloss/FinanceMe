import type { ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, CircleCheck, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { motion } from 'motion/react'
import { AnimatedMoney } from '@/components/money/AnimatedMoney'
import { coverageOf, type Totals } from '@/domain/summary'
import { formatBRL } from '@/domain/money'
import { cn } from '@/lib/utils'

/** "Em mãos agora" — o número principal da tela */
export function HeroCard({ totals }: { totals: Totals }) {
  const negative = totals.emMaos < 0
  return (
    <section
      aria-labelledby="hero-label"
      className="relative overflow-hidden rounded-[1.75rem] bg-hero p-6 text-hero-foreground shadow-lift"
    >
      {/* arco decorativo, eco do logo */}
      <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -top-10 -right-12 size-56 opacity-[0.09]">
        <path d="M138 132A64 64 0 1 1 138 68" fill="none" stroke="currentColor" strokeWidth="26" strokeLinecap="round" />
        <circle cx="152" cy="100" r="15" fill="currentColor" />
      </svg>
      <p id="hero-label" className="flex items-center gap-2 text-sm font-medium text-hero-muted">
        <Wallet className="size-4" aria-hidden /> Em mãos agora
      </p>
      <p className="mt-2 font-mono text-[2.6rem] leading-none font-medium tracking-tight sm:text-5xl">
        <AnimatedMoney value={totals.emMaos} />
      </p>
      <p className="mt-3 text-sm text-hero-muted">
        Recebido <span className="font-medium text-hero-foreground tabular">{formatBRL(totals.recebido)}</span>
        <span aria-hidden> · </span>
        <span className="sr-only">, </span>
        Pago <span className="font-medium text-hero-foreground tabular">{formatBRL(totals.pago)}</span>
      </p>
      {negative && (
        <p className="mt-2 text-xs text-hero-muted">Você já pagou mais do que recebeu neste mês.</p>
      )}
    </section>
  )
}

export function StatCards({ totals }: { totals: Totals }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Stat
        icon={<ArrowDownLeft className="size-4" aria-hidden />}
        tone="income"
        label="Falta receber"
        value={totals.aReceber}
        sub={plural(totals.nAReceber, 'item', 'itens')}
      />
      <Stat
        icon={<ArrowUpRight className="size-4" aria-hidden />}
        tone="expense"
        label="Falta pagar"
        value={totals.aPagar}
        sub={plural(totals.nAPagar, 'item', 'itens')}
      />
    </div>
  )
}

function Stat({
  icon,
  tone,
  label,
  value,
  sub,
}: {
  icon: ReactNode
  tone: 'income' | 'expense'
  label: string
  value: number
  sub: string
}) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-soft">
      <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span
          className={cn(
            'flex size-6 items-center justify-center rounded-full',
            tone === 'income' ? 'bg-income-soft text-income-strong' : 'bg-expense-soft text-expense-strong',
          )}
        >
          {icon}
        </span>
        {label}
      </p>
      <p className="mt-2 text-xl font-semibold tracking-tight">
        <AnimatedMoney value={value} />
      </p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  )
}

export function BalanceCard({ totals }: { totals: Totals }) {
  const v = totals.saldoPrevisto
  const positive = v > 0
  const negative = v < 0
  const Icon = negative ? TrendingDown : TrendingUp
  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3.5 shadow-soft">
      <span
        className={cn(
          'flex size-9 items-center justify-center rounded-xl',
          negative ? 'bg-expense-soft text-expense-strong' : positive ? 'bg-income-soft text-income-strong' : 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Saldo previsto do mês</p>
        <p className="text-xs text-muted-foreground">
          {negative ? 'Negativo: despesas maiores que receitas' : positive ? 'Positivo: sobra no fim do mês' : 'Empatado'}
        </p>
      </div>
      <p
        className={cn(
          'text-lg font-semibold tracking-tight',
          negative ? 'text-expense-strong' : positive ? 'text-income-strong' : 'text-muted-foreground',
        )}
      >
        <AnimatedMoney value={v} signed />
      </p>
    </div>
  )
}

/** Resolve a dor principal: quanto do que já recebi cobre as faturas pendentes */
export function CoverageBar({ totals }: { totals: Totals }) {
  const c = coverageOf(totals)
  const pct = Math.round(c.ratio * 100)
  if (c.pendente <= 0) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3.5 shadow-soft">
        <CircleCheck className="size-5 text-income-strong" aria-hidden />
        <p className="text-sm">
          <span className="font-medium">Nenhuma fatura pendente</span>
          <span className="text-muted-foreground"> neste mês.</span>
        </p>
      </div>
    )
  }
  const covered = c.falta <= 0
  return (
    <section aria-labelledby="coverage-title" className="rounded-2xl border bg-card p-4 shadow-soft">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="coverage-title" className="text-sm font-medium">
          Cobertura das faturas
        </h2>
        <span className={cn('text-sm font-semibold tabular', covered ? 'text-income-strong' : 'text-warning-strong')}>
          {pct}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Quanto das faturas pendentes já está coberto pelo dinheiro em mãos"
        className="mt-3 h-3 overflow-hidden rounded-full bg-expense-soft"
      >
        <motion.div
          className="h-full rounded-full bg-income"
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 22 }}
        />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground tabular">{formatBRL(c.disponivel)}</span> já recebidos de{' '}
        <span className="font-medium text-foreground tabular">{formatBRL(c.pendente)}</span> em faturas pendentes
        {covered ? (
          <>
            {' '}
            — <span className="font-medium text-income-strong">dá para pagar tudo</span>
            {c.sobra > 0 && (
              <>
                {' '}
                e sobram <span className="font-medium text-foreground tabular">{formatBRL(c.sobra)}</span>
              </>
            )}
          </>
        ) : (
          <>
            {' '}
            — faltam <span className="font-medium text-warning-strong tabular">{formatBRL(c.falta)}</span>
          </>
        )}
        {totals.aReceber > 0 && !covered && (
          <span className="block text-xs">
            Ainda há {formatBRL(totals.aReceber)} a receber neste mês.
          </span>
        )}
      </p>
    </section>
  )
}

function plural(n: number, one: string, many: string) {
  if (n === 0) return 'nada pendente'
  return `${n} ${n === 1 ? one : many}`
}
