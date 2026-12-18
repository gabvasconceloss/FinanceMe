import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, CircleCheck, Plus, Users } from 'lucide-react'
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/States'
import { Avatar } from '@/components/common/Avatar'
import { Button } from '@/components/ui/button'
import { PersonSheet } from '@/components/manage/ManageSheets'
import { useEntries, usePeople } from '@/data/hooks'
import { personBalances } from '@/domain/selectors'
import { formatBRL, sumMoney } from '@/domain/money'
import { cn } from '@/lib/utils'

export default function PeoplePage() {
  const entriesQ = useEntries()
  const peopleQ = usePeople()
  const [creating, setCreating] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const year = new Date().getFullYear()

  const balances = useMemo(
    () => personBalances(entriesQ.data ?? [], peopleQ.data ?? [], year),
    [entriesQ.data, peopleQ.data, year],
  )
  const active = balances.filter((b) => !b.person.archived)
  const archived = balances.filter((b) => b.person.archived)
  const totalOwed = sumMoney(active.map((b) => b.owes))

  const loading = entriesQ.isPending || peopleQ.isPending
  const error = (entriesQ.isError && !entriesQ.data) || (peopleQ.isError && !peopleQ.data)

  return (
    <div>
      <PageHeader
        title="Pessoas"
        subtitle="Quem te deve e quanto já pagou"
        actions={
          <Button variant="outline" onClick={() => setCreating(true)}>
            <Plus aria-hidden /> Nova
          </Button>
        }
      />

      {loading ? (
        <ListSkeleton rows={5} />
      ) : error ? (
        <ErrorState error={entriesQ.error ?? peopleQ.error} onRetry={() => void Promise.all([entriesQ.refetch(), peopleQ.refetch()])} />
      ) : balances.length === 0 ? (
        <EmptyState
          icon={<Users className="size-6" aria-hidden />}
          title="Nenhuma pessoa ainda"
          description="Importe sua planilha em Ajustes ou crie alguém agora."
          action={
            <Button variant="outline" onClick={() => setCreating(true)}>
              <Plus aria-hidden /> Adicionar pessoa
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-4 rounded-2xl bg-hero px-5 py-4 text-hero-foreground shadow-soft">
            <p className="text-sm text-hero-muted">Total que te devem (todos os meses)</p>
            <p className="mt-1 font-mono text-3xl font-medium tracking-tight tabular">{formatBRL(totalOwed)}</p>
          </div>
          <ul className="space-y-2">
            {active.map((b) => (
              <PersonRow key={b.person.id} b={b} year={year} />
            ))}
          </ul>
          {archived.length > 0 && (
            <div className="mt-6">
              <Button variant="ghost" className="w-full" aria-expanded={showArchived} onClick={() => setShowArchived((v) => !v)}>
                {showArchived ? 'Ocultar' : 'Mostrar'} arquivadas ({archived.length})
              </Button>
              {showArchived && (
                <ul className="mt-2 space-y-2 opacity-70">
                  {archived.map((b) => (
                    <PersonRow key={b.person.id} b={b} year={year} />
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
      <PersonSheet person={null} open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}

function PersonRow({ b, year }: { b: ReturnType<typeof personBalances>[number]; year: number }) {
  const owes = b.owes > 0
  return (
    <li>
      <Link
        to={`/pessoas/${b.person.id}`}
        className="flex min-h-16 items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-soft transition-colors hover:bg-accent/40"
      >
        <Avatar name={b.person.name} color={b.person.color} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{b.person.name}</span>
          <span className="block text-xs text-muted-foreground">
            pagou <span className="font-medium text-foreground tabular">{formatBRL(b.paidThisYear)}</span> em {year}
          </span>
        </span>
        <span className="text-right">
          {owes ? (
            <>
              <span className="block text-xs text-muted-foreground">deve</span>
              <span className={cn('block font-semibold tabular text-income-strong')}>{formatBRL(b.owes)}</span>
              <span className="block text-xs text-muted-foreground">
                {b.openCount} {b.openCount === 1 ? 'item' : 'itens'}
              </span>
            </>
          ) : (
            <span className="flex items-center gap-1 text-xs font-medium text-income-strong">
              <CircleCheck className="size-3.5" aria-hidden /> em dia
            </span>
          )}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  )
}
