import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowLeft, ArchiveRestore, CircleCheck, FileSpreadsheet, FileUp, LoaderCircle, TriangleAlert, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useAccounts, useEntries, usePeople, useSeries } from '@/data/hooks'
import * as api from '@/data/api'
import { backupStats, isBackupJson, parseBackup, type Backup } from '@/export/backup'
import { friendlyError } from '@/lib/firebase'
import { cn } from '@/lib/utils'
import { formatBRL } from '@/domain/money'
import { formatDateBR, monthShort } from '@/domain/months'
import type { MonthKey } from '@/domain/types'
import { isSeedJson, parseSeed } from '@/import/seed'
import { previewMonths } from '@/import/normalize'
import { applyImport, existingCounts, newNames, type ImportResult } from '@/import/apply'
import type { ImportMonth } from '@/import/types'

interface Parsed {
  fileName: string
  kind: 'json' | 'xlsx'
  months: ImportMonth[]
}

export default function ImportPage() {
  const { data: entries = [] } = useEntries()
  const { data: people = [] } = usePeople()
  const { data: accounts = [] } = useAccounts()
  const { data: series = [] } = useSeries()
  const navigate = useNavigate()
  const [parsed, setParsed] = useState<Parsed | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [replace, setReplace] = useState<Set<MonthKey>>(new Set())
  const [busy, setBusy] = useState<string | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [dragging, setDragging] = useState(false)
  const [backup, setBackup] = useState<{ fileName: string; data: Backup } | null>(null)
  const [restoreReplace, setRestoreReplace] = useState(false)
  const [restored, setRestored] = useState<{ written: number; removed: number } | null>(null)

  const counts = useMemo(() => existingCounts(entries), [entries])
  const preview = useMemo(() => (parsed ? previewMonths(parsed.months) : []), [parsed])
  const names = useMemo(() => (parsed ? newNames(parsed.months, people, accounts) : null), [parsed, people, accounts])
  const warnings = useMemo(
    () =>
      parsed?.months.flatMap((m) =>
        [...m.receitas, ...m.despesas]
          .filter((r) => r.warning)
          .map((r) => ({ month: m.month, text: `${m.label}: “${r.description}” (${formatBRL(r.amount)}) foi ${r.warning}` })),
      ) ?? [],
    [parsed],
  )

  const existingInFile = preview.filter((p) => counts.has(p.month))
  const toImport = preview.filter((p) => !counts.has(p.month) || replace.has(p.month))
  const nEntries = toImport.reduce((s, p) => s + p.nReceitas + p.nDespesas, 0)

  async function onFile(file: File) {
    setError(null)
    setResult(null)
    setParsed(null)
    setReplace(new Set())
    setBackup(null)
    setRestored(null)
    try {
      const existingPeople = people.map((p) => p.name)
      if (/\.xlsx?$/i.test(file.name)) {
        const XLSX = await import('xlsx')
        const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true })
        const { parseWorkbook } = await import('@/import/xlsx')
        const months = parseWorkbook(wb, { existingPeople })
        if (!months.length) throw new Error('Não encontrei abas de mês (ex.: “Dezembro 2026”) nesta planilha.')
        setParsed({ fileName: file.name, kind: 'xlsx', months })
      } else {
        const raw = JSON.parse(await file.text())
        if (isBackupJson(raw)) {
          setBackup({ fileName: file.name, data: parseBackup(raw) })
          return
        }
        if (!isSeedJson(raw)) throw new Error('Este JSON não está no formato esperado (lista de "months" com receitas e despesas).')
        setParsed({ fileName: file.name, kind: 'json', months: parseSeed(raw, existingPeople) })
      }
    } catch (e) {
      setError(e instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : friendlyError(e))
    }
  }

  async function runImport() {
    if (!parsed) return
    if (!navigator.onLine) {
      toast.error('Conecte-se à internet para importar.')
      return
    }
    setBusy('Preparando…')
    try {
      const r = await applyImport(parsed.months, replace, { entries, people, accounts }, setBusy)
      setResult(r)
      setParsed(null)
      toast.success(`${r.entries} lançamentos importados`)
    } catch (e) {
      toast.error(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  async function runRestore() {
    if (!backup) return
    if (!navigator.onLine) {
      toast.error('Conecte-se à internet para restaurar.')
      return
    }
    setBusy('Preparando…')
    try {
      const r = await api.restoreBackup(backup.data.data, { entries, people, accounts, series }, restoreReplace, setBusy)
      setRestored(r)
      setBackup(null)
      toast.success('Backup restaurado')
    } catch (e) {
      toast.error(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  const toggleReplace = (m: MonthKey, on: boolean) =>
    setReplace((s) => {
      const n = new Set(s)
      if (on) n.add(m)
      else n.delete(m)
      return n
    })

  return (
    <div className="pb-28">
      <PageHeader
        title="Importar"
        subtitle="Planilha (.xlsx), seed (.json) ou um backup do app"
        actions={
          <Button variant="ghost" size="icon" asChild>
            <Link to="/ajustes" aria-label="Voltar para Ajustes">
              <ArrowLeft />
            </Link>
          </Button>
        }
      />

      {restored ? (
        <section className="rounded-2xl border bg-card p-6 text-center shadow-soft">
          <CircleCheck className="mx-auto size-10 text-income-strong" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold">Backup restaurado</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {restored.written} registros gravados
            {restored.removed > 0 && ` · ${restored.removed} que não estavam no backup foram apagados`}
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button onClick={() => navigate('/')}>Ir para o mês atual</Button>
          </div>
        </section>
      ) : result ? (
        <section className="rounded-2xl border bg-card p-6 text-center shadow-soft">
          <CircleCheck className="mx-auto size-10 text-income-strong" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold">Importação concluída</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {result.entries} lançamentos em {result.months} meses · {result.newPeople} pessoas e {result.newAccounts} contas
            novas
            {result.replaced > 0 && ` · ${result.replaced} lançamentos antigos substituídos`}
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button onClick={() => navigate('/resumo')}>Conferir no Resumo</Button>
            <Button variant="outline" onClick={() => navigate('/')}>
              Ir para o mês atual
            </Button>
          </div>
        </section>
      ) : (
        <label
          htmlFor="import-file"
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const f = e.dataTransfer.files[0]
            if (f) void onFile(f)
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed bg-card px-6 py-8 text-center transition-colors hover:bg-accent/40',
            dragging && 'border-income bg-income-soft',
          )}
        >
          <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <FileUp className="size-6" aria-hidden />
          </span>
          <span className="text-sm font-medium">{parsed ? 'Escolher outro arquivo' : 'Escolher arquivo'}</span>
          <span className="max-w-xs text-xs text-muted-foreground">
            Aceita a planilha (uma aba por mês), o <code>seed_dados.json</code> ou um backup exportado pelo app. Nada é
            gravado antes de você conferir a prévia.
          </span>
          <input
            id="import-file"
            type="file"
            accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onFile(f)
              e.target.value = ''
            }}
          />
        </label>
      )}

      {error && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-2xl bg-expense-soft px-4 py-3 text-sm text-expense-strong">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      )}

      {backup && (
        <BackupPreview
          fileName={backup.fileName}
          backup={backup.data}
          replace={restoreReplace}
          onReplace={setRestoreReplace}
          hasData={entries.length + people.length + accounts.length > 0}
          busy={busy}
          onRestore={() => void runRestore()}
        />
      )}

      {parsed && names && (
        <>
          <section className="mt-6 rounded-2xl border bg-card p-5 shadow-soft">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="size-5 text-muted-foreground" aria-hidden />
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{parsed.fileName}</h2>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <Stat label="Meses" value={String(preview.length)} />
              <Stat label="Lançamentos" value={String(preview.reduce((s, p) => s + p.nReceitas + p.nDespesas, 0))} />
              <Stat label="Pessoas" value={`${names.totalPeople}`} sub={names.people.length ? `${names.people.length} novas` : 'nenhuma nova'} />
              <Stat label="Contas" value={`${names.totalAccounts}`} sub={names.accounts.length ? `${names.accounts.length} novas` : 'nenhuma nova'} />
            </dl>
            {names.people.length > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">Novas pessoas: {names.people.join(', ')}</p>
            )}
          </section>

          {warnings.length > 0 && (
            <section className="mt-4 rounded-2xl border border-warning/40 bg-warning-soft p-4 text-sm text-warning-strong">
              <h2 className="flex items-center gap-2 font-semibold">
                <TriangleAlert className="size-4" aria-hidden /> Confira {warnings.length === 1 ? 'esta linha' : 'estas linhas'}
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {warnings.map((w, i) => (
                  <li key={i}>{w.text}</li>
                ))}
              </ul>
            </section>
          )}

          {existingInFile.length > 0 && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-soft">
              <label htmlFor="replace-all" className="min-w-0 flex-1 text-sm">
                <span className="block font-medium">Substituir todos os meses que já existem</span>
                <span className="block text-xs text-muted-foreground">
                  {existingInFile.length} {existingInFile.length === 1 ? 'mês já tem' : 'meses já têm'} lançamentos no app.
                  Sem marcar, eles são pulados.
                </span>
              </label>
              <Switch
                id="replace-all"
                checked={existingInFile.every((p) => replace.has(p.month))}
                onCheckedChange={(on) => setReplace(on ? new Set(existingInFile.map((p) => p.month)) : new Set())}
              />
            </div>
          )}

          <ul className="mt-4 space-y-2">
            {preview.map((p) => {
              const exists = counts.get(p.month)
              const skipped = exists && !replace.has(p.month)
              return (
                <li key={p.month} className={cn('rounded-2xl border bg-card px-4 py-3 shadow-soft', skipped && 'opacity-60')}>
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{p.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.nReceitas} a receber · {p.nDespesas} a pagar
                      </p>
                    </div>
                    {exists ? (
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning-strong">
                          já existe ({exists})
                        </span>
                        <Switch
                          aria-label={`Substituir ${p.label}`}
                          checked={replace.has(p.month)}
                          onCheckedChange={(on) => toggleReplace(p.month, on)}
                        />
                      </div>
                    ) : (
                      <span className="rounded-full bg-income-soft px-2 py-0.5 text-xs font-medium text-income-strong">novo</span>
                    )}
                  </div>
                  <dl className="mt-2 grid grid-cols-4 gap-2 text-xs">
                    <Mini label="Receita" value={p.totals.receitaTotal} />
                    <Mini label="Recebido" value={p.totals.recebido} />
                    <Mini label="Despesas" value={p.totals.despesaTotal} />
                    <Mini label="Saldo" value={p.totals.saldoPrevisto} tone />
                  </dl>
                </li>
              )
            })}
          </ul>

          <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+60px)] z-30 border-t bg-card/95 px-4 py-3 backdrop-blur md:bottom-0 md:left-64">
            <div className="mx-auto flex max-w-3xl items-center gap-3">
              <p className="min-w-0 flex-1 text-xs text-muted-foreground" aria-live="polite">
                {busy ??
                  (toImport.length
                    ? `${nEntries} lançamentos em ${toImport.length} meses (${monthShort(toImport[0].month)} a ${monthShort(toImport.at(-1)!.month)})`
                    : 'Nada para importar: marque os meses que quer substituir')}
              </p>
              <Button onClick={() => void runImport()} disabled={!!busy || !toImport.length}>
                {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
                Importar {toImport.length ? `${toImport.length} meses` : ''}
              </Button>
            </div>
          </div>
        </>
      )}
      {result && (
        <p className="sr-only" role="status">
          Importação concluída
        </p>
      )}
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-muted px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-base font-semibold tabular">{value}</dd>
      {sub && <dd className="text-xs text-muted-foreground">{sub}</dd>}
    </div>
  )
}

function Mini({ label, value, tone }: { label: string; value: number; tone?: boolean }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'font-medium tabular',
          tone && value < 0 && 'text-expense-strong',
          tone && value > 0 && 'text-income-strong',
        )}
      >
        {formatBRL(value)}
      </dd>
    </div>
  )
}

function BackupPreview({
  fileName,
  backup,
  replace,
  onReplace,
  hasData,
  busy,
  onRestore,
}: {
  fileName: string
  backup: Backup
  replace: boolean
  onReplace: (v: boolean) => void
  hasData: boolean
  busy: string | null
  onRestore: () => void
}) {
  const st = backupStats(backup)
  return (
    <section className="mt-6 rounded-2xl border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-3">
        <ArchiveRestore className="size-5 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">{fileName}</h2>
          <p className="text-xs text-muted-foreground">Backup de {formatDateBR(backup.exported_at.slice(0, 10))}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Stat label="Lançamentos" value={String(st.entries)} sub={`em ${st.months} meses`} />
        <Stat label="Pessoas" value={String(st.people)} />
        <Stat label="Contas" value={String(st.accounts)} />
        <Stat label="Séries" value={String(st.series)} sub="parcelas e mensais" />
      </dl>
      {hasData && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-muted px-4 py-3">
          <label htmlFor="restore-replace" className="min-w-0 flex-1 text-sm">
            <span className="block font-medium">Deixar o app igual ao backup</span>
            <span className="block text-xs text-muted-foreground">
              {replace
                ? 'O que estiver no app e não estiver no backup será apagado.'
                : 'Sem marcar, o backup é somado ao que já existe (itens iguais são atualizados).'}
            </span>
          </label>
          <Switch id="restore-replace" checked={replace} onCheckedChange={onReplace} />
        </div>
      )}
      <div className="mt-4 flex items-center gap-3">
        <p className="min-w-0 flex-1 text-xs text-muted-foreground" aria-live="polite">
          {busy}
        </p>
        <Button onClick={onRestore} disabled={!!busy} variant={replace ? 'destructive' : 'default'}>
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <ArchiveRestore aria-hidden />}
          Restaurar backup
        </Button>
      </div>
    </section>
  )
}
