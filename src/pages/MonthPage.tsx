import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Inbox, Plus, Search, X } from 'lucide-react'
import { useUI } from '@/app/ui'
import { useAccounts, useAccountsMap, useEntries, usePeople, usePeopleMap } from '@/data/hooks'
import { EntryGroupCard } from '@/components/entries/EntryGroupCard'
import { EntryActionsSheet } from '@/components/entries/EntryActionsSheet'
import { useEntryActions } from '@/components/entries/useEntryActions'
import { BalanceCard, CoverageBar, HeroCard, StatCards } from '@/components/month/MonthSummary'
import { EmptyState, ErrorState, ListSkeleton, PageSkeleton } from '@/components/common/States'
import { Segmented } from '@/components/common/Segmented'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { addMonths, currentMonthKey, monthLabel, monthName, parseMonthKey } from '@/domain/months'
import { filterEntries, groupEntries, type StatusFilter } from '@/domain/selectors'
import { summarize } from '@/domain/summary'
import { formatBRL } from '@/domain/money'
import type { Entry, EntryType } from '@/domain/types'
import { cn } from '@/lib/utils'

export default function MonthPage() {
  const { activeMonth, setActiveMonth, openQuickAdd } = useUI()
  const entriesQ = useEntries()
  usePeople()
  useAccounts()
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
  const expenseGroups = useMemo(() => groupEntries(visible, 'despesa', people, accounts), [visible, people, accounts])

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

  return (
    <div className="pb-4">
      {/* topo com seletor de mês: arraste para os lados para trocar de mês */}
      <motion.div
        onPanEnd={onSwipe}
        style={{ touchAction: 'pan-y' }}
        className="pt-4 md:pt-8"
      >
        <header className="flex items-center justify-between gap-2 pb-4">
          <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => go(-1)}>
            <ChevronLeft className="size-5" />
          </Button>
          <div className="min-w-0 text-center">
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.h1
                key={activeMonth}
                custom={direction}
                initial={{ opacity: 0, x: direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -24 }}
                transition={{ duration: 0.2 }}
                className="text-2xl font-semibold tracking-tight"
                aria-live="polite"
              >
                {monthName(activeMonth)}{' '}
                <span className="font-normal text-muted-foreground">{parseMonthKey(activeMonth).year}</span>
              </motion.h1>
            </AnimatePresence>
            <div className="flex h-6 items-center justify-center">
              {!isCurrent ? (
                <button
                  type="button"
                  onClick={() => {
                    setDirection(activeMonth > currentMonthKey() ? -1 : 1)
                    setActiveMonth(currentMonthKey())
                  }}
                  className="rounded-full px-3 py-0.5 text-xs font-medium text-income-strong hover:bg-income-soft"
                >
                  Voltar para o mês atual
                </button>
              ) : (
                <span className="text-xs text-muted-foreground">Mês atual</span>
              )}
            </div>
          </div>
          <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => go(1)}>
            <ChevronRight className="size-5" />
          </Button>
        </header>

        {entriesQ.isError && !entriesQ.data ? (
          <ErrorState error={entriesQ.error} onRetry={() => entriesQ.refetch()} />
        ) : (
          <div className="space-y-3">
            <HeroCard totals={totals} />
            <StatCards totals={totals} />
            <BalanceCard totals={totals} />
            <CoverageBar totals={totals} />
          </div>
        )}
      </motion.div>

      {/* filtros */}
      <div className="mt-6 flex items-center gap-2">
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
                  <EntryGroupCard key={g.key} group={g} type="despesa" accounts={accounts} actions={actions} onOpenMenu={setMenuEntry} />
                ))}
              </Section>
            </>
          )}
        </motion.div>
      </AnimatePresence>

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
    <section aria-label={title} className="mt-8">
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
