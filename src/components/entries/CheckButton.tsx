import { motion } from 'motion/react'
import type { Entry } from '@/domain/types'
import { cn } from '@/lib/utils'

/** Círculo de status: vazio (pendente), parcial (anel âmbar proporcional), concluído (check animado) */
export function CheckButton({ entry, onToggle }: { entry: Entry; onToggle: () => void }) {
  const done = entry.status === 'concluido'
  const partial = entry.status === 'parcial'
  const income = entry.type === 'receita'
  const pct = partial && entry.amount ? Math.min(100, (entry.settled_amount / entry.amount) * 100) : 0
  const action = income ? 'recebido' : 'pago'
  const label = done
    ? `${entry.description}: ${action}. Toque para voltar a pendente`
    : `Marcar ${entry.description} como ${action}`

  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.stopPropagation()
        onToggle()
      }}
      aria-pressed={done}
      aria-label={label}
      className="-ml-1.5 flex size-11 shrink-0 items-center justify-center rounded-full"
    >
      <span
        className={cn(
          'relative flex size-[26px] items-center justify-center rounded-full border-2 transition-colors',
          done ? (income ? 'border-income' : 'border-expense') : partial ? 'border-warning' : 'border-muted-foreground/40',
        )}
        style={
          partial
            ? { background: `conic-gradient(var(--warning) ${pct}%, transparent 0)` }
            : undefined
        }
      >
        <motion.span
          className={cn('absolute -inset-0.5 rounded-full', income ? 'bg-income' : 'bg-expense')}
          initial={false}
          animate={{ scale: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 520, damping: 28 }}
        />
        <svg viewBox="0 0 24 24" className="relative size-4 text-card" aria-hidden>
          <motion.path
            d="M5 12.5l4.2 4.2L19 7"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
            transition={{ duration: 0.28, delay: done ? 0.08 : 0, ease: 'easeOut' }}
          />
        </svg>
      </span>
    </button>
  )
}
