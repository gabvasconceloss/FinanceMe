import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Layers, MessageCircle, Pencil, Plus } from 'lucide-react'
import { EmptyState, ListSkeleton, PageHeader } from '@/components/common/States'
import { Avatar } from '@/components/common/Avatar'
import { Button } from '@/components/ui/button'
import { PersonSheet } from '@/components/manage/ManageSheets'
import { ChargeSheet } from '@/components/people/ChargeSheet'
import { EntryRow } from '@/components/entries/EntryRow'
import { EntryActionsSheet } from '@/components/entries/EntryActionsSheet'
import { useEntryActions } from '@/components/entries/useEntryActions'
import { useEntries, usePeople } from '@/data/hooks'
import { useUI } from '@/app/ui'
import { installmentPlans, personBalances } from '@/domain/selectors'
import { formatBRL, sumMoney } from '@/domain/money'
import { remainingOf } from '@/domain/summary'
import { shortDescription } from '@/domain/naming'
import { addMonths, currentMonthKey, monthLabel, monthShort } from '@/domain/months'
import type { Entry } from '@/domain/types'

export default function PersonPage() {
  const { id } = useParams()
  const { data: entries, isPending } = useEntries()
  const { data: people } = usePeople()
  const { openQuickAdd } = useUI()
  const actions = useEntryActions()
  const [menuEntry, setMenuEntry] = useState<Entry | null>(null)
  const [editing, setEditing] = useState(false)
  const [charging, setCharging] = useState(false)
  const [showOld, setShowOld] = useState(false)
  const year = new Date().getFullYear()

  const person = people?.find((p) => p.id === id) ?? null
  const mine = useMemo(() => (entries ?? []).filter((e) => e.type === 'receita' && e.person_id === id), [entries, id])
  const balance = useMemo(() => (person ? personBalances(mine, [person], year)[0] : null), [mine, person, year])
  const plans = useMemo(() => installmentPlans(mine), [mine])
  const pending = useMemo(
    () => mine.filter((e) => e.status !== 'concluido' && e.amount != null).sort((a, b) => a.month.localeCompare(b.month)),
    [mine],
  )
  const cur = currentMonthKey()
  const dueNow = useMemo(() => sumMoney(pending.filter((e) => e.month <= cur).map(remainingOf)), [pending, cur])
  const byMonth = useMemo(() => {
    const m = new Map<string, Entry[]>()
    for (const e of [...mine].sort((a, b) => b.month.localeCompare(a.month) || a.sort_order - b.sort_order)) {
      const l = m.get(e.month)
      if (l) l.push(e)
      else m.set(e.month, [e])
    }
    return [...m.entries()]
  }, [mine])
  const liveMenu = menuEntry ? (entries?.find((e) => e.id === menuEntry.id) ?? null) : null

  if (isPending || !people) return <ListSkeleton rows={5} />
  if (!person || !balance)
    return (
      <EmptyState
        className="mt-10"
        title="Pessoa não encontrada"
        action={
          <Button variant="outline" asChild>
            <Link to="/pessoas">Voltar para Pessoas</Link>
          </Button>
        }
      />
    )

  // meses passados com tudo resolvido ficam escondidos até pedir
  const cutoff = addMonths(cur, -3)
  const visibleMonths = showOld
    ? byMonth
    : byMonth.filter(([m, list]) => m >= cutoff || list.some((e) => e.status !== 'concluido'))
  const hiddenMonths = byMonth.length - visibleMonths.length

  const activePlans = plans.filter((p) => p.paid < p.total)

  return (
    <div>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <Avatar name={person.name} color={person.color} className="size-10 text-xs" />
            {person.name}
          </span>
        }
        subtitle={person.phone ?? undefined}
        actions={
          <>
            <Button variant="ghost" size="icon" asChild>
              <Link to="/pessoas" aria-label="Voltar para Pessoas">
                <ArrowLeft />
              </Link>
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Editar ${person.name}`} onClick={() => setEditing(true)}>
              <Pencil />
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-hero p-4 text-hero-foreground shadow-soft">
          <p className="text-xs text-hero-muted">Falta receber</p>
          <p className="mt-1 text-[1.35rem] leading-tight font-semibold tracking-tight tabular sm:text-2xl">
            {formatBRL(balance.owes)}
          </p>
          <p className="text-xs text-hero-muted">
            {balance.openCount} {balance.openCount === 1 ? 'item' : 'itens'}
            {dueNow > 0 && dueNow < balance.owes && ` · ${formatBRL(dueNow)} até este mês`}
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-soft">
          <p className="text-xs text-muted-foreground">Pagou em {year}</p>
          <p className="mt-1 text-[1.35rem] leading-tight font-semibold tracking-tight tabular sm:text-2xl">
            {formatBRL(balance.paidThisYear)}
          </p>
          <p className="text-xs text-muted-foreground">desde sempre: {formatBRL(balance.paidTotal)}</p>
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        <Button className="flex-1" size="lg" disabled={!pending.length} onClick={() => setCharging(true)}>
          <MessageCircle aria-hidden /> Cobrar no WhatsApp
        </Button>
        <Button
          variant="outline"
          size="lg"
          aria-label={`Novo lançamento de ${person.name}`}
          onClick={() => openQuickAdd({ type: 'receita', personId: person.id })}
        >
          <Plus />
        </Button>
      </div>

      {activePlans.length > 0 && (
        <section className="mt-8" aria-labelledby="plans-title">
          <h2 id="plans-title" className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight">
            <Layers className="size-5 text-muted-foreground" aria-hidden /> Parcelamentos ativos
          </h2>
          <ul className="space-y-2">
            {activePlans.map((p) => {
              const pct = Math.round((p.paid / p.total) * 100)
              return (
                <li key={p.key} className="rounded-2xl border bg-card p-4 shadow-soft">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-semibold">{shortDescription(p.description, person.name)}</p>
                    <p className="shrink-0 text-sm tabular">
                      falta <span className="font-semibold">{formatBRL(p.amountOpen)}</span>
                    </p>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={p.total}
                    aria-valuenow={p.paid}
                    aria-label={`${p.paid} de ${p.total} parcelas pagas`}
                    className="mt-3 flex gap-1"
                  >
                    {Array.from({ length: p.total }, (_, i) => (
                      <span key={i} className={i < p.paid ? 'h-2 flex-1 rounded-full bg-income' : 'h-2 flex-1 rounded-full bg-muted'} />
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {p.paid} de {p.total} pagas ({pct}%)
                    {p.nextMonth && ` · próxima em ${monthShort(p.nextMonth)}`}
                  </p>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="mt-8" aria-labelledby="timeline-title">
        <h2 id="timeline-title" className="mb-3 text-lg font-semibold tracking-tight">
          Linha do tempo
        </h2>
        {byMonth.length === 0 ? (
          <EmptyState title={`Nenhum lançamento de ${person.name}`} />
        ) : (
          <ol className="relative space-y-5 border-l-2 border-border pl-4">
            {visibleMonths.map(([month, list]) => (
              <li key={month}>
                <span aria-hidden className="absolute -left-[7px] mt-1.5 size-3 rounded-full border-2 border-background bg-muted-foreground/50" />
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{monthLabel(month)}</h3>
                <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-soft">
                  {list.map((e) => (
                    <li key={e.id}>
                      <EntryRow entry={e} actions={actions} onOpenMenu={setMenuEntry} groupLabel={person.name} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
        {hiddenMonths > 0 && (
          <Button variant="outline" className="mt-4 w-full" onClick={() => setShowOld(true)}>
            Mostrar meses anteriores ({hiddenMonths})
          </Button>
        )}
      </section>

      <EntryActionsSheet entry={liveMenu} onClose={() => setMenuEntry(null)} actions={actions} />
      <PersonSheet person={person} open={editing} onClose={() => setEditing(false)} />
      <ChargeSheet person={person} pending={pending} open={charging} onClose={() => setCharging(false)} />
    </div>
  )
}
