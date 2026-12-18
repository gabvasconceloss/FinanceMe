import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BarChart3, CalendarRange, Scale, TrendingDown } from 'lucide-react'
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/States'
import { Segmented } from '@/components/common/Segmented'
import { ChartTooltip } from '@/components/charts/ChartTooltip'
import { useEntries, usePeopleMap } from '@/data/hooks'
import { useUI } from '@/app/ui'
import { addTotals, EMPTY_TOTALS, summarizeByMonth, type Totals } from '@/domain/summary'
import { formatBRL, formatBRLCompact, sumMoney } from '@/domain/money'
import { currentMonthKey, monthKey, monthLabel, monthName, MONTH_SHORT, parseMonthKey } from '@/domain/months'
import type { MonthKey } from '@/domain/types'
import { cn } from '@/lib/utils'

/** valor sem o "R$" (a tabela diz a moeda no título) */
const plain = (v: number, opts?: { signed?: boolean }) => formatBRL(v, opts).replace(/R\$\s?/, '')

const OTHERS_COLOR = '#8a8f98'
const NO_PERSON_COLOR = '#c3c7cd'
const TOP_PEOPLE = 5

export default function SummaryPage() {
  const entriesQ = useEntries()
  const peopleMap = usePeopleMap()
  const navigate = useNavigate()
  const { setActiveMonth } = useUI()
  const entries = useMemo(() => entriesQ.data ?? [], [entriesQ.data])
  const cur = currentMonthKey()

  const years = useMemo(() => {
    const set = new Set(entries.map((e) => parseMonthKey(e.month).year))
    set.add(parseMonthKey(cur).year)
    return [...set].sort((a, b) => a - b)
  }, [entries, cur])
  const [year, setYear] = useState(() => parseMonthKey(cur).year)

  const byMonth = useMemo(() => summarizeByMonth(entries.filter((e) => e.month.startsWith(`${year}-`))), [entries, year])

  const rows = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const m = monthKey(year, i + 1)
        return { month: m, totals: byMonth.get(m) ?? null }
      }),
    [byMonth, year],
  )
  const withData = rows.filter((r): r is { month: MonthKey; totals: Totals } => r.totals != null)
  const total = withData.reduce((acc, r) => addTotals(acc, r.totals), EMPTY_TOTALS)
  const redMonths = withData.filter((r) => r.totals.saldoPrevisto < 0)
  const avg = withData.length ? sumMoney(withData.map((r) => r.totals.saldoPrevisto)) / withData.length : 0
  const avgReceita = withData.length ? total.receitaTotal / withData.length : 0
  const avgDespesa = withData.length ? total.despesaTotal / withData.length : 0

  const chartData = rows.map((r) => ({
    month: r.month,
    label: MONTH_SHORT[parseMonthKey(r.month).month - 1],
    Receitas: r.totals?.receitaTotal ?? 0,
    Despesas: r.totals?.despesaTotal ?? 0,
    Saldo: r.totals ? r.totals.saldoPrevisto : null,
  }))

  const byPerson = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of entries) {
      if (e.type !== 'receita' || e.amount == null || !e.month.startsWith(`${year}-`)) continue
      const key = e.person_id ?? ''
      map.set(key, Math.round(((map.get(key) ?? 0) + e.amount) * 100) / 100)
    }
    const list = [...map.entries()]
      .map(([id, value]) => {
        const p = id ? peopleMap.get(id) : undefined
        return { id: id || 'sem', name: p?.name ?? 'Sem pessoa', color: p?.color ?? NO_PERSON_COLOR, value }
      })
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value)
    if (list.length <= TOP_PEOPLE + 1) return list
    const top = list.slice(0, TOP_PEOPLE)
    const rest = list.slice(TOP_PEOPLE)
    return [...top, { id: 'outros', name: `Outros (${rest.length})`, color: OTHERS_COLOR, value: sumMoney(rest.map((r) => r.value)) }]
  }, [entries, peopleMap, year])
  const personTotal = sumMoney(byPerson.map((p) => p.value))

  const goToMonth = (m: MonthKey) => {
    setActiveMonth(m)
    navigate('/')
  }

  return (
    <div>
      <PageHeader title="Resumo" subtitle="O ano inteiro de uma vez" />

      {years.length > 1 && (
        <Segmented
          label="Ano"
          value={String(year)}
          onChange={(v) => setYear(Number(v))}
          options={years.map((y) => ({ value: String(y), label: String(y) }))}
          className="mb-5 max-w-sm"
        />
      )}

      {entriesQ.isPending ? (
        <ListSkeleton rows={5} />
      ) : entriesQ.isError && !entriesQ.data ? (
        <ErrorState error={entriesQ.error} onRetry={() => entriesQ.refetch()} />
      ) : withData.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="size-6" aria-hidden />}
          title={`Nada lançado em ${year}`}
          description="Quando houver lançamentos neste ano, o resumo aparece aqui."
        />
      ) : (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Receitas no ano" value={formatBRL(total.receitaTotal)} hint={`média ${formatBRL(avgReceita)}/mês`} />
            <Kpi label="Despesas no ano" value={formatBRL(total.despesaTotal)} hint={`média ${formatBRL(avgDespesa)}/mês`} />
            <Kpi
              label="Saldo do ano"
              icon={<Scale className="size-4" aria-hidden />}
              value={formatBRL(total.saldoPrevisto, { signed: true })}
              tone={total.saldoPrevisto < 0 ? 'neg' : 'pos'}
              hint={`média ${formatBRL(avg, { signed: true })}/mês`}
            />
            <Kpi
              label="Meses no vermelho"
              icon={<TrendingDown className="size-4" aria-hidden />}
              value={`${redMonths.length} de ${withData.length}`}
              tone={redMonths.length ? 'neg' : 'pos'}
              hint={
                redMonths.length
                  ? redMonths.map((r) => MONTH_SHORT[parseMonthKey(r.month).month - 1]).join(', ')
                  : 'nenhum 🎉'
              }
            />
          </div>

          {/* barras receita × despesa + linha de saldo */}
          <section aria-labelledby="chart-title" className="rounded-2xl border bg-card p-4 shadow-soft">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="chart-title" className="font-semibold">
                Receitas × despesas
              </h2>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legenda">
                <LegendItem swatch={<span className="size-2.5 rounded-sm bg-[var(--chart-income)]" />}>Receitas</LegendItem>
                <LegendItem swatch={<span className="size-2.5 rounded-sm bg-[var(--chart-expense)]" />}>Despesas</LegendItem>
                <LegendItem
                  swatch={
                    <span className="relative h-2.5 w-4">
                      <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-[var(--chart-line)]" />
                      <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-[var(--chart-line)]" />
                    </span>
                  }
                >
                  Saldo
                </LegendItem>
              </ul>
            </div>
            <div className="mt-3 h-64 sm:h-72" aria-hidden>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
                  barGap={2}
                  barCategoryGap="18%"
                  onClick={(s) => {
                    const i = Number(s?.activeTooltipIndex ?? s?.activeIndex)
                    if (Number.isInteger(i) && rows[i]?.totals) goToMonth(rows[i].month)
                  }}
                >
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                  />
                  <YAxis
                    width={64}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) => formatBRLCompact(v)}
                    tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                  />
                  <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--accent)', opacity: 0.6 }} />
                  <Bar dataKey="Receitas" fill="var(--chart-income)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="Despesas" fill="var(--chart-expense)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                  <Line
                    dataKey="Saldo"
                    type="monotone"
                    stroke="var(--chart-line)"
                    strokeWidth={2}
                    connectNulls={false}
                    dot={{ r: 4, fill: 'var(--chart-line)', stroke: 'var(--card)', strokeWidth: 2 }}
                    activeDot={{ r: 5, stroke: 'var(--card)', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Toque num mês da tabela abaixo para abri-lo.</p>
          </section>

          {/* por pessoa */}
          {byPerson.length > 0 && (
            <section aria-labelledby="people-title" className="rounded-2xl border bg-card p-4 shadow-soft">
              <h2 id="people-title" className="font-semibold">
                Receitas por pessoa
              </h2>
              <p className="text-xs text-muted-foreground">Quanto cada um movimentou com você em {year}</p>
              <div className="mt-3 grid items-center gap-4 sm:grid-cols-[12rem_minmax(0,30rem)]">
                <div className="relative mx-auto size-44" aria-hidden>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={byPerson}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="62%"
                        outerRadius="100%"
                        paddingAngle={byPerson.length > 1 ? 2 : 0}
                        cornerRadius={4}
                        stroke="var(--card)"
                        strokeWidth={2}
                        isAnimationActive={false}
                      >
                        {byPerson.map((p) => (
                          <Cell key={p.id} fill={p.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[0.65rem] text-muted-foreground">total</span>
                    <span className="text-sm font-semibold tabular">{formatBRLCompact(personTotal)}</span>
                  </div>
                </div>
                <ul className="space-y-1.5">
                  {byPerson.map((p) => (
                    <li key={p.id} className="flex items-center gap-2 text-sm">
                      <span aria-hidden className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: p.color }} />
                      <span className="min-w-0 flex-1 truncate">{p.name}</span>
                      <span className="font-medium tabular">{formatBRL(p.value)}</span>
                      <span className="w-10 text-right text-xs text-muted-foreground tabular">
                        {Math.round((p.value / personTotal) * 100)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {/* tabela */}
          <section aria-labelledby="table-title" className="overflow-hidden rounded-2xl border bg-card shadow-soft">
            <h2 id="table-title" className="flex items-center gap-2 px-4 pt-4 font-semibold">
              <CalendarRange className="size-4 text-muted-foreground" aria-hidden /> Mês a mês <span className="text-xs font-normal text-muted-foreground">(R$)</span>
            </h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-[13px] sm:text-sm">
                <caption className="sr-only">Resumo mensal de {year}, valores em reais</caption>
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-2 text-left font-medium">Mês</th>
                    <th scope="col" className="px-2 py-2 text-right font-medium">Receitas</th>
                    <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">Recebido</th>
                    <th scope="col" className="px-2 py-2 text-right font-medium">Despesas</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ month, totals: t }) => (
                    <tr
                      key={month}
                      className={cn('border-b last:border-0', month === cur && 'bg-accent/60', !t && 'text-muted-foreground')}
                    >
                      <th scope="row" className="py-0 pr-2 pl-4 text-left font-medium whitespace-nowrap">
                        {t ? (
                          <button
                            type="button"
                            onClick={() => goToMonth(month)}
                            className="-mx-2 min-h-11 rounded-lg px-2 text-left underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            aria-label={`Abrir ${monthLabel(month)}`}
                          >
                            {monthName(month)}
                          </button>
                        ) : (
                          <span className="inline-flex min-h-11 items-center">{monthName(month)}</span>
                        )}
                      </th>
                      <td className="px-2 text-right tabular">{t ? plain(t.receitaTotal) : '—'}</td>
                      <td className="hidden px-2 text-right tabular text-muted-foreground sm:table-cell">{t ? plain(t.recebido) : '—'}</td>
                      <td className="px-2 text-right tabular">{t ? plain(t.despesaTotal) : '—'}</td>
                      <td
                        className={cn(
                          'px-4 text-right font-medium tabular',
                          t && t.saldoPrevisto < 0 && 'text-expense-strong',
                          t && t.saldoPrevisto > 0 && 'text-income-strong',
                        )}
                      >
                        {t ? plain(t.saldoPrevisto, { signed: true }) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 bg-muted/60 font-semibold">
                    <th scope="row" className="py-3 pr-2 pl-4 text-left whitespace-nowrap">Total</th>
                    <td className="px-2 text-right tabular">{plain(total.receitaTotal)}</td>
                    <td className="hidden px-2 text-right tabular sm:table-cell">{plain(total.recebido)}</td>
                    <td className="px-2 text-right tabular">{plain(total.despesaTotal)}</td>
                    <td
                      className={cn(
                        'px-4 text-right tabular',
                        total.saldoPrevisto < 0 ? 'text-expense-strong' : 'text-income-strong',
                      )}
                    >
                      {plain(total.saldoPrevisto, { signed: true })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function Kpi({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string
  value: string
  hint?: string
  icon?: ReactNode
  tone?: 'pos' | 'neg'
}) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-soft">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon}
        {label}
      </p>
      <p
        className={cn(
          'mt-1 text-lg font-semibold tracking-tight tabular sm:text-xl',
          tone === 'neg' && 'text-expense-strong',
          tone === 'pos' && 'text-income-strong',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function LegendItem({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden className="inline-flex items-center">
        {swatch}
      </span>
      {children}
    </li>
  )
}
