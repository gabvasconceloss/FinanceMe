import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, CalendarCheck, ChevronLeft, ChevronRight, Inbox, Plus, Search, X } from 'lucide-react'
import { useUI } from '@/app/ui'
import { useAccounts, useAccountsMap, useEntries, usePeople, usePeopleMap } from '@/data/hooks'
import { EntryGroupCard } from '@/components/entries/EntryGroupCard'
import { EntryActionsSheet } from '@/components/entries/EntryActionsSheet'
import { useEntryActions } from '@/components/entries/useEntryActions'
import { HeroCard, StatRow } from '@/components/month/MonthSummary'
import { EmptyState, ErrorState, ListSkeleton, PageSkeleton } from '@/components/common/States'
import { Segmented } from '@/components/common/Segmented'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { addMonths, currentMonthKey, monthLabel, monthName, parseMonthKey, todayISO } from '@/domain/months'
import { filterEntries, groupEntries, type StatusFilter } from '@/domain/selectors'
import { summarize } from '@/domain/summary'
import { formatBRL } from '@/domain/money'
import type { Entry, EntryType } from '@/domain/types'
import { cn } from '@/lib/utils'
import { accountsMissingDueDay, billAlerts, dueInfo, type DueState } from '@/domain/bills'
import { DueAlerts, MissingDueDay } from '@/components/bills/DueAlerts'

export default function MonthPage() {
  const { activeMonth, setActiveMonth, openQuickAdd } = useUI()
  const entriesQ = useEntries()
  usePeople()
  const accountsQ = useAccounts()
  const people = usePeopleMap()
  const accounts = useAccountsMap()
  const actions = useEntryActions()
  const [filter, setFilter] = useState<StatusFilter>('todos')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuEntry, setMenuEntry] = useState<Entry | null>(null)
  const [direction, setDirection] = useState(0)

  const monthEntries = useMemo(
    () => (entriesQ.data ?? []).filter((e) => e.month === activeMonth),
    [entriesQ.data, activeMonth],
  )
  const totals = useMemo(() => summarize(monthEntries), [monthEntries])
  const visible = useMemo(
    () =>
      filterEntries(monthEntries, filter, query, (e) =>
        [e.person_id && people.get(e.person_id)?.name, e.account_id && accounts.get(e.account_id)?.name].filter(Boolean).join(' '),
      ),
    [monthEntries, filter, query, people, accounts],
  )
  const incomeGroups = useMemo(() => groupEntries(visible, 'receita', people, accounts), [visible, people, accounts])
  const today = todayISO()
  // pagamentos com vencimento perto ou atrasado sobem para o topo e ficam destacados
  const urgency = useMemo(() => {
    const m = new Map<string, DueState>()
    for (const e of monthEntries) {
      if (e.type !== 'despesa' || e.status === 'concluido') continue
      const d = dueInfo(e, e.account_id ? accounts.get(e.account_id) : null, today)
      if (!d || (d.state !== 'atrasada' && d.state !== 'vencendo')) continue
      const k = e.account_id ?? '__none__'
      if (m.get(k) !== 'atrasada') m.set(k, d.state)
    }
    return m
  }, [monthEntries, accounts, today])
  const expenseGroups = useMemo(() => {
    const rank = (k: string) => ({ atrasada: 0, vencendo: 1 })[urgency.get(k) as 'atrasada' | 'vencendo'] ?? 2
    return groupEntries(visible, 'despesa', people, accounts).sort((a, b) => rank(a.key) - rank(b.key))
  }, [visible, people, accounts, urgency])
  const alerts = useMemo(() => billAlerts(entriesQ.data ?? [], accounts, today), [entriesQ.data, accounts, today])
  const missingDue = useMemo(() => accountsMissingDueDay(accountsQ.data ?? []), [accountsQ.data])

  // mantém o item do menu atualizado se ele mudar enquanto o menu está aberto
  const liveMenuEntry = menuEntry ? ((entriesQ.data ?? []).find((e) => e.id === menuEntry.id) ?? null) : null

  const go = (delta: number) => {
    setDirection(delta)
    setActiveMonth(addMonths(activeMonth, delta))
  }
  const isCurrent = activeMonth === currentMonthKey()

  const onSwipe = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 60 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return
    go(info.offset.x < 0 ? 1 : -1)
  }

  if (entriesQ.isPending) return <PageSkeleton />

  const header = (
    <header className="flex items-end justify-between gap-3 pb-5">
      <div className="min-w-0">
        <div className="flex h-6 items-center">
          {!isCurrent ? (
            <button
              type="button"
              onClick={() => {
                setDirection(activeMonth > currentMonthKey() ? -1 : 1)
                setActiveMonth(currentMonthKey())
              }}
              className="-ml-2 flex min-h-8 items-center gap-1 rounded-full px-2 text-xs font-semibold text-brand hover:bg-brand-soft"
            >
              <CalendarCheck className="size-3.5" aria-hidden /> Voltar para o mês atual
            </button>
          ) : (
            <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Mês atual</span>
          )}
        </div>
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.h1
            key={activeMonth}
            custom={direction}
            initial={{ opacity: 0, x: direction * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -24 }}
            transition={{ duration: 0.2 }}
            className="text-[1.75rem] leading-tight font-semibold tracking-tight"
            aria-live="polite"
          >
            {monthName(activeMonth)}{' '}
            <span className="font-normal text-muted-foreground">{parseMonthKey(activeMonth).year}</span>
          </motion.h1>
        </AnimatePresence>
      </div>
      <div className="flex shrink-0 items-center rounded-full border bg-card p-1 shadow-soft">
        <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="Mês anterior" onClick={() => go(-1)}>
          <ChevronLeft className="size-5" />
        </Button>
        <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="Próximo mês" onClick={() => go(1)}>
          <ChevronRight className="size-5" />
        </Button>
      </div>
    </header>
  )

  return (
    <div className="pb-4 lg:grid lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
      {/* resumo do mês: arraste para os lados para trocar de mês. No computador fica fixo à esquerda */}
      <motion.div onPanEnd={onSwipe} style={{ touchAction: 'pan-y' }} className="pt-4 md:pt-8 lg:sticky lg:top-0">
        {header}
        {entriesQ.isError && !entriesQ.data ? (
          <ErrorState error={entriesQ.error} onRetry={() => entriesQ.refetch()} />
        ) : (
          <div className="space-y-3">
            <HeroCard totals={totals} />
            <StatRow totals={totals} />
            {isCurrent && (
              <div className="space-y-3 pt-3">
                <DueAlerts alerts={alerts} accounts={accounts} onPaid={actions.toggle} />
                <MissingDueDay accounts={missingDue} to="/faturas" />
              </div>
            )}
          </div>
        )}
      </motion.div>

      <div className="lg:pt-[5.25rem]">
        {/* filtros */}
        <div className="mt-6 flex items-center gap-2 lg:mt-8">
          <Segmented
            size="sm"
            className="flex-1"
            label="Filtrar lançamentos"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'todos', label: 'Todos' },
              { value: 'pendentes', label: 'Pendentes' },
              { value: 'concluidos', label: 'Concluídos' },
            ]}
          />
          <Button
            variant={searchOpen ? 'secondary' : 'ghost'}
            size="icon"
            aria-label={searchOpen ? 'Fechar busca' : 'Buscar'}
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen((o) => !o)
              if (searchOpen) setQuery('')
            }}
          >
            {searchOpen ? <X /> : <Search />}
          </Button>
        </div>
        {searchOpen && (
          <div className="mt-2">
            <Input
              autoFocus
              type="search"
              aria-label="Buscar neste mês"
              placeholder="Buscar por descrição, pessoa ou valor"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeMonth}
            initial={{ opacity: 0, x: direction * 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -16 }}
            transition={{ duration: 0.18 }}
          >
            {entriesQ.isFetching && !entriesQ.data ? (
              <div className="mt-6">
                <ListSkeleton />
              </div>
            ) : (
              <>
                <Section
                  type="receita"
                  title="A receber"
                  total={totals.aReceber}
                  groups={incomeGroups}
                  filtered={filter !== 'todos' || !!query}
                  empty={monthEntries.every((e) => e.type !== 'receita')}
                  onAdd={() => openQuickAdd({ type: 'receita', month: activeMonth })}
                >
                  {incomeGroups.map((g) => (
                    <EntryGroupCard key={g.key} group={g} type="receita" accounts={accounts} actions={actions} onOpenMenu={setMenuEntry} />
                  ))}
                </Section>
                <Section
                  type="despesa"
                  title="A pagar"
                  total={totals.aPagar}
                  groups={expenseGroups}
                  filtered={filter !== 'todos' || !!query}
                  empty={monthEntries.every((e) => e.type !== 'despesa')}
                  onAdd={() => openQuickAdd({ type: 'despesa', month: activeMonth })}
                >
                  {expenseGroups.map((g) => (
                    <EntryGroupCard
                      key={g.key}
                      group={g}
                      type="despesa"
                      accounts={accounts}
                      actions={actions}
                      onOpenMenu={setMenuEntry}
                      urgency={urgency.get(g.key)}
                    />
                  ))}
                </Section>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <EntryActionsSheet entry={liveMenuEntry} onClose={() => setMenuEntry(null)} actions={actions} />
      <p className="sr-only" aria-live="polite">
        {monthLabel(activeMonth)}: em mãos {formatBRL(totals.emMaos)}
      </p>
    </div>
  )
}

function Section({
  type,
  title,
  total,
  groups,
  filtered,
  empty,
  onAdd,
  children,
}: {
  type: EntryType
  title: string
  total: number
  groups: unknown[]
  filtered: boolean
  empty: boolean
  onAdd: () => void
  children: ReactNode
}) {
  const income = type === 'receita'
  const Icon = income ? ArrowDownLeft : ArrowUpRight
  return (
    <section aria-label={title} className="mt-8 first:mt-6">
      <div className="mb-3 flex items-center gap-2">
        <span
          className={cn(
            'flex size-7 items-center justify-center rounded-full',
            income ? 'bg-income-soft text-income-strong' : 'bg-expense-soft text-expense-strong',
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {total > 0 && <span className="text-sm text-muted-foreground tabular">· falta {formatBRL(total)}</span>}
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto"
          aria-label={income ? 'Adicionar receita' : 'Adicionar despesa'}
          onClick={onAdd}
        >
          <Plus />
        </Button>
      </div>
      {groups.length ? (
        <div className="space-y-3">{children}</div>
      ) : empty ? (
        <EmptyState
          icon={<Inbox className="size-6" aria-hidden />}
          title={income ? 'Nenhuma receita neste mês' : 'Nenhuma despesa neste mês'}
          action={
            <Button variant="outline" onClick={onAdd}>
              <Plus aria-hidden /> {income ? 'Adicionar receita' : 'Adicionar despesa'}
            </Button>
          }
        />
      ) : (
        <EmptyState title={filtered ? 'Nada encontrado com esse filtro' : 'Nada por aqui'} />
      )}
    </section>
  )
}
