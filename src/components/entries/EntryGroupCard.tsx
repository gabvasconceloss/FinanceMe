import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlarmClock, CircleCheck, ChevronDown } from 'lucide-react'
import { EntryRow } from './EntryRow'
import type { EntryActions } from './useEntryActions'
import { Avatar } from '@/components/common/Avatar'
import type { EntryGroup } from '@/domain/selectors'
import { formatBRL } from '@/domain/money'
import type { Account, Entry, EntryType } from '@/domain/types'
import { cn } from '@/lib/utils'
import type { DueState } from '@/domain/bills'

export function EntryGroupCard({
  group,
  type,
  accounts,
  actions,
  onOpenMenu,
  urgency,
}: {
  /** destaque quando há pagamento atrasado ou vencendo neste grupo */
  urgency?: DueState
  group: EntryGroup
  type: EntryType
  accounts: Map<string, Account>
  actions: EntryActions
  onOpenMenu: (e: Entry) => void
}) {
  const allDone = group.entries.every((e) => e.status === 'concluido')
  const [open, setOpen] = useState(true)
  const contentId = `group-${type}-${group.key}`
  const total = type === 'receita' ? group.totals.receitaTotal : group.totals.despesaTotal
  const openCount = type === 'receita' ? group.totals.nAReceber : group.totals.nAPagar

  return (
    <section
      className={cn(
        'overflow-hidden rounded-2xl border bg-card shadow-soft',
        urgency === 'atrasada' && 'border-expense/60 ring-1 ring-expense/30',
        urgency === 'vencendo' && 'border-warning/70 ring-1 ring-warning/30',
      )}
    >
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-accent/50"
        >
          <Avatar name={group.label} color={group.color} className="size-8 text-[10px]" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{group.label}</span>
            <span className="block text-xs text-muted-foreground">
              {group.entries.length} {group.entries.length === 1 ? 'item' : 'itens'}
              {openCount > 0 && !allDone && ` · ${openCount} pendente${openCount > 1 ? 's' : ''}`}
            </span>
            {urgency && (
              <span
                className={cn(
                  'mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                  urgency === 'atrasada' ? 'bg-expense-soft text-expense-strong' : 'bg-warning-soft text-warning-strong',
                )}
              >
                <AlarmClock className="size-3" aria-hidden />
                {urgency === 'atrasada' ? 'Pagamento atrasado' : 'Vence em breve'}
              </span>
            )}
          </span>
          <span className="text-right">
            {allDone ? (
              <span className={cn('flex items-center gap-1 text-xs font-medium', type === 'receita' ? 'text-income-strong' : 'text-expense-strong')}>
                <CircleCheck className="size-3.5" aria-hidden />
                {type === 'receita' ? 'tudo recebido' : 'tudo pago'}
              </span>
            ) : (
              <span className="block text-xs text-muted-foreground">
                falta <span className="font-medium text-foreground tabular">{formatBRL(group.open)}</span>
              </span>
            )}
            <span className="block text-xs text-muted-foreground tabular">de {formatBRL(total)}</span>
          </span>
          <ChevronDown
            className={cn('size-4 shrink-0 text-muted-foreground transition-transform', !open && '-rotate-90')}
            aria-hidden
          />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={contentId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <ul className="divide-y border-t">
              <AnimatePresence initial={false}>
                {group.entries.map((e) => (
                  <motion.li
                    key={e.id}
                    layout="position"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  >
                    <EntryRow
                      entry={e}
                      account={e.account_id ? accounts.get(e.account_id) : null}
                      actions={actions}
                      onOpenMenu={onOpenMenu}
                      groupLabel={group.personId || group.accountId ? group.label : undefined}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
