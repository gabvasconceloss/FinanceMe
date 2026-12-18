import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlarmClock, CircleCheck, CreditCard, Pencil, Plus, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/States'
import { Avatar } from '@/components/common/Avatar'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/money/MoneyInput'
import { ChartTooltip } from '@/components/charts/ChartTooltip'
import { AccountSheet } from '@/components/manage/ManageSheets'
import { EntryRow } from '@/components/entries/EntryRow'
import { EntryActionsSheet } from '@/components/entries/EntryActionsSheet'
import { useEntryActions } from '@/components/entries/useEntryActions'
import { useAccounts, useAccountsMap, useEntries, useUpdateEntry } from '@/data/hooks'
import { useUI } from '@/app/ui'
import { dueInfo, dueLabel } from '@/domain/bills'
import { amountChangePatch } from '@/domain/entryOps'
import { formatBRL, sumMoney } from '@/domain/money'
import { addMonths, currentMonthKey, formatDayShort, monthLabel, monthShort, monthsRange, todayISO } from '@/domain/months'
import type { Account, Entry } from '@/domain/types'
import { cn } from '@/lib/utils'

/** Atrasos mais antigos que isso não entram em "Atenção" (provavelmente só não foram marcados) */
const ALERT_WINDOW_DAYS = 60
const ALERTS_SHOWN = 3

const KIND_LABEL = { cartao: 'Cartão', emprestimo: 'Empréstimo', outro: 'Conta' } as const

export default function BillsPage() {
  const entriesQ = useEntries()
  const accountsQ = useAccounts()
  const accountsMap = useAccountsMap()
  const actions = useEntryActions()
  const [menuEntry, setMenuEntry] = useState<Entry | null>(null)
  const [editing, setEditing] = useState<Account | null | 'new'>(null)
  const [allAlerts, setAllAlerts] = useState(false)
  const today = todayISO()

  const expenses = useMemo(() => (entriesQ.data ?? []).filter((e) => e.type === 'despesa'), [entriesQ.data])

  const alerts = useMemo(
    () =>
      expenses
        .map((e) => ({ e, due: dueInfo(e, e.account_id ? accountsMap.get(e.account_id) : null, today) }))
        .filter((x) => x.due && (x.due.state === 'vencendo' || (x.due.state === 'atrasada' && x.due.days >= -ALERT_WINDOW_DAYS)))
        .sort((a, b) => a.due!.days - b.due!.days),
    [expenses, accountsMap, today],
  )

  const accounts = useMemo(() => {
    const used = new Set(expenses.map((e) => e.account_id))
    return (accountsQ.data ?? []).filter((a) => !a.archived || used.has(a.id))
  }, [accountsQ.data, expenses])
  const orphan = expenses.filter((e) => !e.account_id)
  const liveMenu = menuEntry ? (entriesQ.data?.find((e) => e.id === menuEntry.id) ?? null) : null

  const loading = entriesQ.isPending || accountsQ.isPending

  return (
    <div>
      <PageHeader
        title="Faturas"
        subtitle="Cartões, empréstimos e contas do mês"
        actions={
          <Button variant="outline" onClick={() => setEditing('new')}>
            <Plus aria-hidden /> Nova conta
          </Button>
        }
      />

      {loading ? (
        <ListSkeleton rows={4} />
      ) : entriesQ.isError && !entriesQ.data ? (
        <ErrorState error={entriesQ.error} onRetry={() => entriesQ.refetch()} />
      ) : (
        <div className="space-y-6">
          {alerts.length > 0 && (
            <section aria-labelledby="alerts-title" className="space-y-2">
              <h2 id="alerts-title" className="flex items-center gap-2 text-sm font-semibold">
                <AlarmClock className="size-4 text-warning-strong" aria-hidden /> Atenção
              </h2>
              <ul className="space-y-2">
                {(allAlerts ? alerts : alerts.slice(0, ALERTS_SHOWN)).map(({ e, due }) => {
                  const acc = e.account_id ? accountsMap.get(e.account_id) : undefined
                  const late = due!.state === 'atrasada'
                  return (
                    <li
                      key={e.id}
                      className={cn(
                        'flex items-center gap-3 rounded-2xl border px-4 py-3',
                        late ? 'border-expense/40 bg-expense-soft' : 'border-warning/40 bg-warning-soft',
                      )}
                    >
                      <TriangleAlert className={cn('size-5 shrink-0', late ? 'text-expense-strong' : 'text-warning-strong')} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {acc ? `${acc.name} · ${monthShort(e.month)}` : e.description}
                        </span>
                        <span className={cn('block text-xs font-medium', late ? 'text-expense-strong' : 'text-warning-strong')}>
                          {formatDayShort(due!.date)} · {dueLabel(due!)}
                        </span>
                      </span>
                      <span className="text-sm font-semibold tabular">{formatBRL(e.amount)}</span>
                      <Button size="sm" variant="outline" onClick={() => actions.toggle(e)}>
                        Paguei
                      </Button>
                    </li>
                  )
                })}
              </ul>
              {alerts.length > ALERTS_SHOWN && (
                <Button variant="ghost" size="sm" className="w-full" onClick={() => setAllAlerts((v) => !v)}>
                  {allAlerts ? 'Mostrar menos' : `Ver todas (${alerts.length})`}
                </Button>
              )}
            </section>
          )}

          {accounts.length === 0 && orphan.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="size-6" aria-hidden />}
              title="Nenhuma conta ainda"
              description="Crie seus cartões e empréstimos, ou importe a planilha em Ajustes."
              action={
                <Button variant="outline" onClick={() => setEditing('new')}>
                  <Plus aria-hidden /> Nova conta
                </Button>
              }
            />
          ) : (
            accounts.map((a) => (
              <AccountCard
                key={a.id}
                account={a}
                entries={expenses.filter((e) => e.account_id === a.id)}
                onEdit={() => setEditing(a)}
                onOpenMenu={setMenuEntry}
                actions={actions}
              />
            ))
          )}
          {orphan.length > 0 && (
            <AccountCard
              account={null}
              entries={orphan}
              onEdit={() => {}}
              onOpenMenu={setMenuEntry}
              actions={actions}
            />
          )}
        </div>
      )}

      <EntryActionsSheet entry={liveMenu} onClose={() => setMenuEntry(null)} actions={actions} />
      <AccountSheet
        account={editing === 'new' ? null : editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}

function AccountCard({
  account,
  entries,
  onEdit,
  onOpenMenu,
  actions,
}: {
  account: Account | null
  entries: Entry[]
  onEdit: () => void
  onOpenMenu: (e: Entry) => void
  actions: ReturnType<typeof useEntryActions>
}) {
  const { openQuickAdd } = useUI()
  const [showAll, setShowAll] = useState(false)
  const cur = currentMonthKey()
  const name = account?.name ?? 'Outras despesas'
  const color = account?.color ?? '#8a8f98'
  const current = entries.filter((e) => e.month === cur)

  const history = useMemo(() => {
    const months = monthsRange(addMonths(cur, -9), addMonths(cur, 2))
    return months.map((m) => {
      const list = entries.filter((e) => e.month === m)
      const known = list.filter((e) => e.amount != null)
      return {
        month: m,
        label: monthShort(m),
        Fatura: known.length ? sumMoney(known.map((e) => e.amount)) : 0,
        future: m > cur,
        current: m === cur,
      }
    })
  }, [entries, cur])
  const hasHistory = history.some((h) => h.Fatura > 0)

  const sorted = [...entries].sort((a, b) => b.month.localeCompare(a.month))
  const visible = showAll ? sorted : sorted.filter((e) => e.month >= addMonths(cur, -2) && e.month <= addMonths(cur, 3))

  return (
    <section aria-label={name} className="overflow-hidden rounded-2xl border bg-card shadow-soft">
      <header className="flex items-center gap-3 px-4 pt-4">
        <Avatar name={name} color={color} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{name}</h2>
          <p className="text-xs text-muted-foreground">
            {account ? KIND_LABEL[account.kind] : 'Sem conta definida'}
            {account?.due_day ? ` · vence dia ${account.due_day}` : ''}
          </p>
        </div>
        {account && (
          <Button variant="ghost" size="icon-sm" aria-label={`Editar ${name}`} onClick={onEdit}>
            <Pencil />
          </Button>
        )}
      </header>

      {/* fatura do mês atual */}
      <div className="px-4 pt-4">
        <p className="text-xs font-medium text-muted-foreground">{monthLabel(cur)}</p>
        {current.length === 0 ? (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-2.5">
            <span className="text-sm text-muted-foreground">Nenhuma fatura lançada</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => openQuickAdd({ type: 'despesa', accountId: account?.id ?? null, month: cur })}
            >
              <Plus aria-hidden /> Lançar
            </Button>
          </div>
        ) : (
          current.map((e) => <CurrentBill key={e.id} entry={e} account={account} />)
        )}
      </div>

      {hasHistory && (
        <figure className="mt-4 px-2">
          <figcaption className="sr-only">
            Histórico de {name}:{' '}
            {history
              .filter((h) => h.Fatura > 0)
              .map((h) => `${h.label} ${formatBRL(h.Fatura)}`)
              .join(', ')}
          </figcaption>
          <div className="h-36" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={history} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                  tickFormatter={(v: string) => v.slice(0, 3)}
                  interval={0}
                />
                <YAxis hide domain={[0, 'auto']} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--accent)', opacity: 0.6 }} />
                <Bar dataKey="Fatura" radius={[4, 4, 0, 0]} fill="var(--chart-expense)">
                  {history.map((h) => (
                    <Cell
                      key={h.month}
                      fill="var(--chart-expense)"
                      fillOpacity={h.future ? 0.4 : 1}
                      stroke={h.current ? 'var(--foreground)' : undefined}
                      strokeWidth={h.current ? 1.5 : 0}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </figure>
      )}

      <div className="mt-2 border-t">
        <ul className="divide-y">
          {visible.map((e) => (
            <li key={e.id}>
              <EntryRow
                entry={e}
                account={account}
                actions={actions}
                onOpenMenu={onOpenMenu}
                groupLabel={account?.name}
                showMonth={monthShort(e.month)}
              />
            </li>
          ))}
        </ul>
        {sorted.length > visible.length || showAll ? (
          <Button variant="ghost" className="w-full rounded-none" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Mostrar só os meses próximos' : `Ver todos os meses (${sorted.length})`}
          </Button>
        ) : null}
      </div>
    </section>
  )
}

/** Fatura do mês: mostra valor/status e permite registrar o valor quando a fatura chega */
function CurrentBill({ entry, account }: { entry: Entry; account: Account | null }) {
  const update = useUpdateEntry()
  const [value, setValue] = useState<number | null>(entry.amount)
  const [editing, setEditing] = useState(entry.amount == null)
  const due = dueInfo(entry, account, todayISO())
  const done = entry.status === 'concluido'

  if (editing) {
    return (
      <form
        className="mt-2 flex items-center gap-2"
        onSubmit={(ev) => {
          ev.preventDefault()
          update.mutate({ id: entry.id, patch: amountChangePatch(entry, value) })
          toast.success(value == null ? 'Valor removido' : `Fatura registrada: ${formatBRL(value)}`)
          setEditing(false)
        }}
      >
        <MoneyInput
          value={value}
          onChange={setValue}
          className="flex-1"
          aria-label={`Valor da fatura de ${entry.description}`}
          autoFocus={entry.amount != null}
        />
        <Button type="submit">Salvar</Button>
      </form>
    )
  }
  return (
    <div className="mt-1 flex items-center gap-3">
      <p className={cn('font-mono text-3xl font-medium tracking-tight tabular', done && 'text-muted-foreground')}>
        {formatBRL(entry.amount)}
      </p>
      <Button variant="ghost" size="icon-sm" aria-label="Alterar valor da fatura" onClick={() => setEditing(true)}>
        <Pencil />
      </Button>
      <span className="ml-auto text-right text-xs">
        {done ? (
          <span className="flex items-center gap-1 font-medium text-income-strong">
            <CircleCheck className="size-3.5" aria-hidden /> paga
          </span>
        ) : entry.status === 'parcial' ? (
          <span className="font-medium text-warning-strong">pago {formatBRL(entry.settled_amount)}</span>
        ) : (
          <span className="font-medium text-warning-strong">pendente</span>
        )}
        {due && !done && (
          <span className={cn('block text-muted-foreground', due.state === 'atrasada' && 'font-medium text-expense-strong')}>
            {dueLabel(due) || `vence ${formatDayShort(due.date)}`}
          </span>
        )}
      </span>
    </div>
  )
}
