import type { ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, CircleCheck, Scale } from 'lucide-react'
import { motion } from 'motion/react'
import { AnimatedMoney } from '@/components/money/AnimatedMoney'
import { coverageOf, type Totals } from '@/domain/summary'
import { formatBRL } from '@/domain/money'
import { cn } from '@/lib/utils'

/**
 * Cartão principal do mês: "Em mãos agora" e, logo abaixo, a resposta para
 * "o que já recebi cobre as faturas que faltam?".
 */
export function HeroCard({ totals }: { totals: Totals }) {
  return (
    <section aria-labelledby="hero-label" className="hero-surface relative overflow-hidden rounded-[1.75rem] p-6 shadow-lift">
      {/* textura sutil: dois anéis da marca */}
      <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -top-16 -right-16 size-64 opacity-[0.07]">
        <circle cx="100" cy="100" r="60" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="100" cy="100" r="90" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>

      <p id="hero-label" className="text-sm font-medium text-hero-muted">
        Em mãos agora
      </p>
      <p className="figure mt-1.5 text-[2.75rem] leading-[1.05] sm:text-5xl">
        <AnimatedMoney value={totals.emMaos} />
      </p>
      <p className="mt-2 text-sm text-hero-muted">
        Recebido <span className="font-medium text-hero-foreground tabular">{formatBRL(totals.recebido)}</span>
        <span aria-hidden> · </span>
        <span className="sr-only">, </span>
        Pago <span className="font-medium text-hero-foreground tabular">{formatBRL(totals.pago)}</span>
      </p>

      <Coverage totals={totals} />
    </section>
  )
}

/** Barra de cobertura das faturas, dentro do cartão principal */
function Coverage({ totals }: { totals: Totals }) {
  const c = coverageOf(totals)
  const pct = Math.round(c.ratio * 100)

  if (c.pendente <= 0) {
    return (
      <p className="mt-5 flex items-center gap-2 border-t border-white/12 pt-4 text-sm text-hero-muted">
        <CircleCheck className="size-4 text-income" aria-hidden />
        Nenhuma fatura pendente neste mês.
      </p>
    )
  }

  const covered = c.falta <= 0
  return (
    <div className="mt-5 border-t border-white/12 pt-4">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span id="coverage-title" className="font-medium">
          Cobertura das faturas
        </span>
        <span className="font-semibold tabular">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-labelledby="coverage-title"
        className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-hero-track"
      >
        <motion.div
          className="h-full rounded-full bg-[oklch(0.8_0.15_163)]"
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 22 }}
        />
      </div>
      <p className="mt-2.5 text-sm leading-relaxed text-hero-muted">
        {covered ? (
          <>
            <span className="font-medium text-hero-foreground">Dá para pagar tudo</span>
            {c.sobra > 0 && (
              <>
                {' '}
                e sobram <span className="font-medium text-hero-foreground tabular">{formatBRL(c.sobra)}</span>
              </>
            )}
            .
          </>
        ) : (
          <>
            Faltam <span className="font-medium text-hero-foreground tabular">{formatBRL(c.falta)}</span> para cobrir{' '}
            <span className="tabular">{formatBRL(c.pendente)}</span> em faturas
            {totals.aReceber > 0 && (
              <>
                {' '}
                — ainda há <span className="tabular">{formatBRL(totals.aReceber)}</span> a receber
              </>
            )}
            .
          </>
        )}
      </p>
    </div>
  )
}

/** A receber · A pagar · Saldo previsto */
export function StatRow({ totals }: { totals: Totals }) {
  // o que ainda vai entrar menos o que ainda vai sair: muda conforme você marca recebido/pago
  const saldo = totals.saldoAberto
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
      <Stat
        icon={<ArrowDownLeft className="size-3.5" aria-hidden />}
        iconClass="bg-income-soft text-income-strong"
        label="A receber"
        value={<AnimatedMoney value={totals.aReceber} />}
        sub={pendingLabel(totals.nAReceber)}
      />
      <Stat
        icon={<ArrowUpRight className="size-3.5" aria-hidden />}
        iconClass="bg-expense-soft text-expense-strong"
        label="A pagar"
        value={<AnimatedMoney value={totals.aPagar} />}
        sub={pendingLabel(totals.nAPagar)}
      />
      <Stat
        className="col-span-2 sm:col-span-1 lg:col-span-2"
        icon={<Scale className="size-3.5" aria-hidden />}
        iconClass={cn(saldo < 0 ? 'bg-expense-soft text-expense-strong' : 'bg-income-soft text-income-strong', saldo === 0 && 'bg-muted text-muted-foreground')}
        label="Saldo previsto do mês"
        value={
          <span className={cn(saldo < 0 ? 'text-expense-strong' : saldo > 0 ? 'text-income-strong' : 'text-muted-foreground')}>
            <AnimatedMoney value={saldo} signed />
          </span>
        }
        sub={
          saldo < 0
            ? 'falta pagar mais do que falta receber'
            : saldo > 0
              ? 'falta receber mais do que falta pagar'
              : 'o que falta receber cobre o que falta pagar'
        }
      />
    </div>
  )
}

function Stat({
  icon,
  iconClass,
  label,
  value,
  sub,
  className,
}: {
  icon: ReactNode
  iconClass: string
  label: string
  value: ReactNode
  sub: string
  className?: string
}) {
  return (
    <div className={cn('rounded-2xl border bg-card px-4 py-3.5 shadow-soft', className)}>
      <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className={cn('flex size-5 items-center justify-center rounded-full', iconClass)}>{icon}</span>
        {label}
      </p>
      <p className="figure mt-1.5 text-xl">{value}</p>
      <p className="truncate text-xs text-muted-foreground">{sub}</p>
    </div>
  )
}

function pendingLabel(n: number) {
  if (n === 0) return 'nada pendente'
  return `${n} ${n === 1 ? 'pendente' : 'pendentes'}`
}
