import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import {
  ChevronRight,
  CircleCheck,
  Download,
  FileJson,
  FileSpreadsheet,
  LoaderCircle,
  LogOut,
  Monitor,
  Moon,
  Share,
  Smartphone,
  SquarePlus,
  Sun,
  TriangleAlert,
  Upload,
  UserCog,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/States'
import { Segmented } from '@/components/common/Segmented'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { saveProfile, useProfile, type Profile } from '@/data/profile'
import { PIX_KIND_LABEL, pixKeyKind } from '@/domain/pix'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/app/auth'
import { useTheme, type ThemeChoice } from '@/app/theme'
import { useAccounts, useEntries, usePeople, useSeries } from '@/data/hooks'
import {
  backupOverdue,
  BACKUP_REMINDER_DAYS,
  buildBackup,
  downloadBlob,
  exportFileName,
  getLastBackup,
  markBackupDone,
} from '@/export/backup'
import { formatDateBR, toISODate } from '@/domain/months'
import { canInstall, isIOS, isStandalone, promptInstall, subscribeInstall } from '@/lib/install'
import { friendlyError } from '@/lib/firebase'
import { cn } from '@/lib/utils'
import { pendingCount, useMembers } from '@/data/useMembers'

const THEMES: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
]


export default function SettingsPage() {
  const { hash } = useLocation()
  // vindo de "Cadastre sua chave Pix" na cobrança: rola até a seção
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash])
  const { theme, setTheme } = useTheme()
  const { signOut, user, isAdmin } = useAuth()

  return (
    <div className="space-y-6">
      <PageHeader title="Ajustes" subtitle={user?.email ?? undefined} />

      <BackupSection />

      <Link
        to="/ajustes/importar"
        className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-5 py-3 shadow-soft hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Upload className="size-5 text-muted-foreground" aria-hidden />
        <span className="flex-1">
          <span className="block text-sm font-semibold">Importar ou restaurar</span>
          <span className="block text-xs text-muted-foreground">Planilha (.xlsx), seed (.json) ou backup do app</span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>

      {isAdmin && <UsersLink />}

      <div id="pix" className="scroll-mt-4">
        <PixSection />
      </div>

      <Card title="Aparência">
        <Segmented
          label="Tema"
          value={theme}
          onChange={setTheme}
          options={THEMES.map((t) => ({
            value: t.value,
            label: (
              <>
                <t.icon className="size-4" aria-hidden /> {t.label}
              </>
            ),
          }))}
        />
      </Card>

      <InstallSection />

      <Card title="Sobre">
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Versão</dt>
            <dd className="tabular">{__APP_VERSION__}</dd>
          </div>
          {user?.email && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Conta</dt>
              <dd className="truncate">{user.email}</dd>
            </div>
          )}
        </dl>
        <Button variant="outline" className="mt-4 w-full" onClick={() => void signOut()}>
          <LogOut aria-hidden /> Sair
        </Button>
      </Card>
    </div>
  )
}

/** Só para o administrador: pedidos de acesso de contas novas */
function UsersLink() {
  const { list } = useMembers(true)
  const pending = pendingCount(list)
  return (
    <Link
      to="/ajustes/usuarios"
      className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-5 py-3 shadow-soft hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <UserCog className="size-5 text-muted-foreground" aria-hidden />
      <span className="flex-1">
        <span className="block text-sm font-semibold">Usuários</span>
        <span className="block text-xs text-muted-foreground">
          {pending
            ? `${pending} ${pending === 1 ? 'pedido aguardando' : 'pedidos aguardando'} liberação`
            : 'Liberar quem criou conta no FinanceMe'}
        </span>
      </span>
      {pending > 0 && (
        <span className="rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning-strong tabular">
          {pending}
        </span>
      )}
      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
    </Link>
  )
}

function Card({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  const id = `card-${title.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <section aria-labelledby={id} className="rounded-2xl border bg-card p-5 shadow-soft">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={id} className="text-sm font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/* ───────────────────────── backup / exportação */

function BackupSection() {
  const entries = useEntries()
  const people = usePeople()
  const accounts = useAccounts()
  const series = useSeries()
  const [last, setLast] = useState(getLastBackup)
  const [busy, setBusy] = useState<'json' | 'xlsx' | null>(null)
  const overdue = backupOverdue(last)
  const ready = !!entries.data && !!people.data && !!accounts.data && !!series.data
  const empty = ready && entries.data!.length === 0

  const data = () => ({
    entries: entries.data ?? [],
    people: people.data ?? [],
    accounts: accounts.data ?? [],
    series: series.data ?? [],
  })

  function exportJson() {
    setBusy('json')
    try {
      const backup = buildBackup(data(), __APP_VERSION__)
      downloadBlob(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), exportFileName('backup'))
      markBackupDone()
      setLast(getLastBackup())
      toast.success('Backup baixado. Guarde o arquivo em um lugar seguro (Drive, e-mail…).')
    } catch (e) {
      toast.error(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  async function exportXlsx() {
    setBusy('xlsx')
    try {
      const [{ buildWorkbook }, XLSX] = await Promise.all([import('@/export/workbook'), import('xlsx')])
      const wb = buildWorkbook(data())
      const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
      downloadBlob(
        new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        exportFileName('planilha'),
      )
      toast.success('Planilha baixada')
    } catch (e) {
      toast.error(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card title="Backup e exportação">
      <div
        className={cn(
          'flex items-start gap-3 rounded-xl px-4 py-3 text-sm',
          overdue && !empty ? 'bg-warning-soft text-warning-strong' : 'bg-muted',
        )}
        role={overdue && !empty ? 'status' : undefined}
      >
        {overdue && !empty ? (
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        ) : (
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-income-strong" aria-hidden />
        )}
        <p>
          {last ? (
            <>
              Último backup em <strong className="font-semibold">{formatDateBR(toISODate(last))}</strong>.
            </>
          ) : (
            'Você ainda não fez nenhum backup neste aparelho.'
          )}{' '}
          {overdue && !empty && `Faça um a cada ${BACKUP_REMINDER_DAYS} dias para não perder nada.`}
        </p>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Button onClick={exportJson} disabled={!ready || !!busy} variant={overdue && !empty ? 'default' : 'outline'}>
          {busy === 'json' ? <LoaderCircle className="animate-spin" aria-hidden /> : <FileJson aria-hidden />}
          Baixar backup (.json)
        </Button>
        <Button variant="outline" onClick={() => void exportXlsx()} disabled={!ready || !!busy || empty}>
          {busy === 'xlsx' ? <LoaderCircle className="animate-spin" aria-hidden /> : <FileSpreadsheet aria-hidden />}
          Baixar planilha (.xlsx)
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        O backup guarda tudo e pode ser restaurado em “Importar ou restaurar”. A planilha sai no mesmo layout da sua
        original, com uma aba por mês e o Resumo Anual.
      </p>
    </Card>
  )
}

/* ───────────────────────── chave Pix para cobranças */

function PixSection() {
  const { profile, loading } = useProfile()
  // o formulário só monta depois de carregar, para começar com o valor salvo
  return (
    <Card title="Cobrança por Pix">
      <p className="mb-4 text-sm text-muted-foreground">
        A chave vai junto na mensagem de cobrança do WhatsApp, pronta para a pessoa copiar.
      </p>
      {loading ? <div className="h-28 animate-pulse rounded-xl bg-muted" /> : <PixForm key={profile.pix_key ?? ''} initial={profile} />}
    </Card>
  )
}

function PixForm({ initial }: { initial: Profile }) {
  const [key, setKey] = useState(initial.pix_key ?? '')
  const [holder, setHolder] = useState(initial.pix_holder ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const kind = pixKeyKind(key)
  const dirty = key.trim() !== (initial.pix_key ?? '') || holder.trim() !== (initial.pix_holder ?? '')

  async function save(e: FormEvent) {
    e.preventDefault()
    const k = key.trim()
    if (k && !kind) return setError('Não parece uma chave Pix. Use CPF, CNPJ, e-mail, celular ou a chave aleatória.')
    setSaving(true)
    try {
      await saveProfile({ pix_key: k || null, pix_holder: holder.trim() || null })
      toast.success(k ? 'Chave Pix salva' : 'Chave Pix removida')
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="pix-key">Chave Pix</Label>
        <Input
          id="pix-key"
          value={key}
          maxLength={140}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="CPF, e-mail, celular ou chave aleatória"
          aria-invalid={!!error}
          aria-describedby="pix-key-help"
          onChange={(e) => {
            setKey(e.target.value)
            setError(null)
          }}
        />
        <p id="pix-key-help" className={cn('text-xs', error ? 'text-expense-strong' : 'text-muted-foreground')}>
          {error ?? (key.trim() ? (kind ? `Reconhecida como ${PIX_KIND_LABEL[kind]}` : 'Tipo de chave não reconhecido') : 'Opcional')}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pix-holder">
          Nome do titular <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Input
          id="pix-holder"
          value={holder}
          maxLength={80}
          autoComplete="name"
          placeholder="Como aparece no banco"
          onChange={(e) => setHolder(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">Ajuda a pessoa a conferir que o Pix é para você.</p>
      </div>
      <Button type="submit" className="w-full" disabled={!dirty || saving}>
        {saving && <LoaderCircle className="animate-spin" aria-hidden />}
        Salvar chave Pix
      </Button>
    </form>
  )
}

/* ───────────────────────── instalar app */

function InstallSection() {
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false)
  const standalone = isStandalone()
  const ios = isIOS()

  return (
    <Card title="Instalar o app">
      {standalone ? (
        <p className="flex items-center gap-2 text-sm">
          <CircleCheck className="size-4 text-income-strong" aria-hidden /> Você já está usando o app instalado.
        </p>
      ) : installable ? (
        <>
          <p className="text-sm text-muted-foreground">
            Instale o FinanceMe na tela inicial: abre em tela cheia, como um app, e funciona sem internet para consulta.
          </p>
          <Button
            className="mt-3 w-full"
            onClick={() =>
              void promptInstall().then((ok) => ok && toast.success('App instalado! Procure o ícone “FinanceMe”.'))
            }
          >
            <Download aria-hidden /> Instalar app
          </Button>
        </>
      ) : ios ? (
        <ol className="space-y-2 text-sm">
          <li className="flex items-start gap-3">
            <Step n={1} />
            <span>
              Abra este site no <strong>Safari</strong>.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Step n={2} />
            <span>
              Toque em <Share className="inline size-4 align-text-bottom" aria-label="Compartilhar" /> (Compartilhar), na
              barra de baixo.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Step n={3} />
            <span>
              Escolha <SquarePlus className="inline size-4 align-text-bottom" aria-hidden />{' '}
              <strong>Adicionar à Tela de Início</strong> e depois <strong>Adicionar</strong>.
            </span>
          </li>
        </ol>
      ) : (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            No celular Android, abra no Chrome e toque em <strong>⋮ → Instalar app</strong>. No computador, use o ícone de
            instalar na barra de endereço do Chrome ou Edge.
          </span>
        </p>
      )}
    </Card>
  )
}

function Step({ n }: { n: number }) {
  return (
    <span
      aria-hidden
      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular"
    >
      {n}
    </span>
  )
}
