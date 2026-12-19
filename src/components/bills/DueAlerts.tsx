import { useState } from 'react'
import { Link } from 'react-router'
import { AlarmClock, CalendarX, ChevronRight, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dueLabel, type BillAlert } from '@/domain/bills'
import { formatBRL } from '@/domain/money'
import { formatDayShort, monthShort } from '@/domain/months'
import type { Account, Entry } from '@/domain/types'
import { cn } from '@/lib/utils'

const SHOWN = 3

/** Contas atrasadas ou vencendo, com botão para marcar como paga */
export function DueAlerts({
  alerts,
  accounts,
  onPaid,
  title = 'Vencimentos',
}: {
  alerts: BillAlert[]
  accounts: Map<string, Account>
  onPaid: (e: Entry) => void
  title?: string
}) {
  const [all, setAll] = useState(false)
  if (!alerts.length) return null
  const late = alerts.filter((a) => a.due.state === 'atrasada').length

  return (
    <section aria-labelledby="due-alerts-title" className="space-y-2">
      <h2 id="due-alerts-title" className="flex items-center gap-2 text-sm font-semibold">
        <AlarmClock className={cn('size-4', late ? 'text-expense-strong' : 'text-warning-strong')} aria-hidden />
        {title}
        <span className="font-normal text-muted-foreground">
          · {late ? `${late} atrasada${late > 1 ? 's' : ''}` : `${alerts.length} vencendo`}
        </span>
      </h2>
      <ul className="space-y-2">
        {(all ? alerts : alerts.slice(0, SHOWN)).map(({ entry: e, due }) => {
          const acc = e.account_id ? accounts.get(e.account_id) : undefined
          const isLate = due.state === 'atrasada'
          return (
            <li
              key={e.id}
              className={cn(
                'flex items-center gap-3 rounded-2xl border px-4 py-3',
                isLate ? 'border-expense/40 bg-expense-soft' : 'border-warning/40 bg-warning-soft',
              )}
            >
              <TriangleAlert className={cn('size-5 shrink-0', isLate ? 'text-expense-strong' : 'text-warning-strong')} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {acc ? `${acc.name} · ${monthShort(e.month)}` : e.description}
                </span>
                <span className={cn('block text-xs font-medium', isLate ? 'text-expense-strong' : 'text-warning-strong')}>
                  {formatDayShort(due.date)} · {dueLabel(due)}
                </span>
              </span>
              <span className="text-sm font-semibold tabular">{e.amount == null ? 'a definir' : formatBRL(e.amount)}</span>
              <Button size="sm" variant="outline" onClick={() => onPaid(e)}>
                Paguei
              </Button>
            </li>
          )
        })}
      </ul>
      {alerts.length > SHOWN && (
        <Button variant="ghost" size="sm" className="w-full" onClick={() => setAll((v) => !v)}>
          {all ? 'Mostrar menos' : `Ver todos (${alerts.length})`}
        </Button>
      )}
    </section>
  )
}

/** Aviso: cartões/empréstimos sem dia de vencimento (obrigatório) */
export function MissingDueDay({ accounts, to, onFix }: { accounts: Account[]; to?: string; onFix?: (a: Account) => void }) {
  if (!accounts.length) return null
  const names = accounts.map((a) => a.name)
  const text =
    names.length === 1
      ? `${names[0]} está sem dia de vencimento.`
      : `${names.slice(0, -1).join(', ')} e ${names.at(-1)} estão sem dia de vencimento.`
  const body = (
    <>
      <CalendarX className="size-5 shrink-0 text-warning-strong" aria-hidden />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">Defina o vencimento</span>
        <span className="block text-xs text-warning-strong">{text} Sem ele não há alerta de pagamento.</span>
      </span>
    </>
  )
  const cls = 'flex items-center gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3'
  if (to)
    return (
      <Link to={to} className={cn(cls, 'hover:bg-warning-soft/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none')}>
        {body}
        <ChevronRight className="size-4 shrink-0 text-warning-strong" aria-hidden />
      </Link>
    )
  return (
    <div className={cls}>
      {body}
      {onFix && accounts.length === 1 && (
        <Button size="sm" variant="outline" onClick={() => onFix(accounts[0])}>
          Definir
        </Button>
      )}
    </div>
  )
}
