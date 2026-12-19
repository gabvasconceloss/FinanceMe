import { useState, type ReactNode } from 'react'
import { Check, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Segmented } from '@/components/common/Segmented'
import {
  useAccounts,
  useDeleteAccount,
  useDeletePerson,
  usePeople,
  useSaveAccount,
  useSavePerson,
} from '@/data/hooks'
import { ACCOUNT_COLORS, accountKind, nameKey, PERSON_COLORS, pickColor } from '@/domain/naming'
import type { Account, AccountKind, Person } from '@/domain/types'
import { cn } from '@/lib/utils'
import { requiresDueDay } from '@/domain/bills'

function Shell({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()} repositionInputs={false}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-lg overflow-y-auto px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <DrawerTitle className="text-lg font-semibold">{title}</DrawerTitle>
            <Button variant="ghost" size="icon" aria-label="Fechar" onClick={onClose}>
              <X />
            </Button>
          </div>
          <DrawerDescription className="sr-only">{description}</DrawerDescription>
          {open && children}
        </div>
      </DrawerContent>
    </Drawer>
  )
}

function ColorPicker({ value, onChange, palette }: { value: string; onChange: (c: string) => void; palette: string[] }) {
  return (
    <div role="radiogroup" aria-label="Cor" className="flex flex-wrap gap-2">
      {palette.map((c, i) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={`Cor ${i + 1}`}
          onClick={() => onChange(c)}
          className={cn(
            'flex size-11 items-center justify-center rounded-full ring-offset-2 ring-offset-card transition-shadow',
            value === c && 'ring-2 ring-foreground',
          )}
          style={{ backgroundColor: c }}
        >
          {value === c && <Check className="size-4 text-white drop-shadow" aria-hidden />}
        </button>
      ))}
    </div>
  )
}

function DangerZone({ label, onDelete }: { label: string; onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false)
  return confirm ? (
    <div className="space-y-2 rounded-2xl border border-destructive/40 p-3">
      <p className="text-sm">Excluir {label}? Os lançamentos continuam, só perdem o vínculo.</p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={() => setConfirm(false)}>
          Cancelar
        </Button>
        <Button type="button" variant="destructive" className="flex-1" onClick={onDelete}>
          Excluir
        </Button>
      </div>
    </div>
  ) : (
    <Button type="button" variant="ghost" className="w-full text-destructive" onClick={() => setConfirm(true)}>
      <Trash2 aria-hidden /> Excluir {label}
    </Button>
  )
}

export function PersonSheet({ person, open, onClose }: { person: Person | null; open: boolean; onClose: () => void }) {
  return (
    <Shell
      open={open}
      onClose={onClose}
      title={person ? 'Editar pessoa' : 'Nova pessoa'}
      description="Nome, cor e telefone para cobrança pelo WhatsApp"
    >
      <PersonForm key={person?.id ?? 'new'} person={person} onDone={onClose} />
    </Shell>
  )
}

function PersonForm({ person, onDone }: { person: Person | null; onDone: () => void }) {
  const { data: people = [] } = usePeople()
  const save = useSavePerson()
  const del = useDeletePerson()
  const [name, setName] = useState(person?.name ?? '')
  const [color, setColor] = useState(person?.color ?? pickColor(PERSON_COLORS, people.length))
  const [phone, setPhone] = useState(person?.phone ?? '')
  const [archived, setArchived] = useState(person?.archived ?? false)
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      className="mt-2 space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        const n = name.trim()
        if (!n) return setError('Informe o nome')
        if (people.some((p) => p.id !== person?.id && nameKey(p.name) === nameKey(n)))
          return setError('Já existe uma pessoa com esse nome')
        save.mutate({ id: person?.id ?? crypto.randomUUID(), name: n, color, phone: phone.trim() || null, archived })
        toast.success(person ? 'Pessoa atualizada' : 'Pessoa criada')
        onDone()
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="p-name">Nome</Label>
        <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!error} autoFocus={!person} />
        {error && <p className="text-xs text-expense-strong">{error}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-phone">
          WhatsApp <span className="font-normal text-muted-foreground">(com DDD)</span>
        </Label>
        <Input
          id="p-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(91) 98888-7777"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <span className="text-sm font-medium">Cor</span>
        <ColorPicker value={color} onChange={setColor} palette={PERSON_COLORS} />
      </div>
      <div className="flex min-h-11 items-center gap-3">
        <label htmlFor="p-archived" className="flex-1 text-sm">
          <span className="block font-medium">Arquivar</span>
          <span className="block text-xs text-muted-foreground">Some dos atalhos, mas o histórico fica</span>
        </label>
        <Switch id="p-archived" checked={archived} onCheckedChange={setArchived} />
      </div>
      <Button type="submit" size="lg" className="w-full">
        Salvar
      </Button>
      {person && (
        <DangerZone
          label={person.name}
          onDelete={() => {
            del.mutate(person.id)
            toast(`${person.name} excluída`)
            onDone()
          }}
        />
      )}
    </form>
  )
}

const KINDS: { value: AccountKind; label: string }[] = [
  { value: 'cartao', label: 'Cartão' },
  { value: 'emprestimo', label: 'Empréstimo' },
  { value: 'outro', label: 'Outro' },
]

export function AccountSheet({ account, open, onClose }: { account: Account | null; open: boolean; onClose: () => void }) {
  return (
    <Shell
      open={open}
      onClose={onClose}
      title={account ? 'Editar conta' : 'Nova conta'}
      description="Nome, tipo, cor e dia de vencimento"
    >
      <AccountForm key={account?.id ?? 'new'} account={account} onDone={onClose} />
    </Shell>
  )
}

function AccountForm({ account, onDone }: { account: Account | null; onDone: () => void }) {
  const { data: accounts = [] } = useAccounts()
  const save = useSaveAccount()
  const del = useDeleteAccount()
  const [name, setName] = useState(account?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'cartao')
  const [color, setColor] = useState(account?.color ?? pickColor(ACCOUNT_COLORS, accounts.length))
  const [dueDay, setDueDay] = useState(account?.due_day ? String(account.due_day) : '')
  const [archived, setArchived] = useState(account?.archived ?? false)
  const [error, setError] = useState<string | null>(null)
  const [dueError, setDueError] = useState<string | null>(null)
  const dueRequired = requiresDueDay(kind)

  return (
    <form
      className="mt-2 space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        setDueError(null)
        const n = name.trim()
        if (!n) return setError('Informe o nome')
        if (accounts.some((a) => a.id !== account?.id && nameKey(a.name) === nameKey(n)))
          return setError('Já existe uma conta com esse nome')
        const d = dueDay ? Number(dueDay) : null
        if (d == null && requiresDueDay(kind))
          return setDueError(`Informe o dia de vencimento ${kind === 'cartao' ? 'do cartão' : 'do empréstimo'}`)
        if (d != null && (!Number.isInteger(d) || d < 1 || d > 31)) return setDueError('Dia de vencimento entre 1 e 31')
        save.mutate({ id: account?.id ?? crypto.randomUUID(), name: n, kind, color, due_day: d, archived })
        toast.success(account ? 'Conta atualizada' : 'Conta criada')
        onDone()
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="a-name">Nome</Label>
        <Input
          id="a-name"
          value={name}
          placeholder="Ex.: Cartão 1"
          onChange={(e) => {
            setName(e.target.value)
            if (!account) setKind(accountKind(e.target.value))
          }}
          aria-invalid={!!error}
          autoFocus={!account}
        />
        {error && <p className="text-xs text-expense-strong">{error}</p>}
      </div>
      <div className="space-y-2">
        <span className="text-sm font-medium">Tipo</span>
        <Segmented label="Tipo da conta" value={kind} onChange={setKind} options={KINDS} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="a-due">
          Dia de vencimento{' '}
          <span className="font-normal text-muted-foreground">{dueRequired ? '(obrigatório)' : '(opcional)'}</span>
        </Label>
        <Input
          id="a-due"
          type="number"
          inputMode="numeric"
          min={1}
          max={31}
          placeholder="Ex.: 10"
          value={dueDay}
          aria-required={dueRequired}
          aria-invalid={!!dueError}
          aria-describedby={dueError ? 'a-due-error' : 'a-due-hint'}
          onChange={(e) => {
            setDueDay(e.target.value)
            setDueError(null)
          }}
        />
        {dueError ? (
          <p id="a-due-error" className="text-xs text-expense-strong">
            {dueError}
          </p>
        ) : (
          <p id="a-due-hint" className="text-xs text-muted-foreground">
            Usado para avisar quando a fatura estiver perto de vencer ou atrasada.
          </p>
        )}
      </div>
      <div className="space-y-2">
        <span className="text-sm font-medium">Cor</span>
        <ColorPicker value={color} onChange={setColor} palette={ACCOUNT_COLORS} />
      </div>
      <div className="flex min-h-11 items-center gap-3">
        <label htmlFor="a-archived" className="flex-1 text-sm">
          <span className="block font-medium">Arquivar</span>
          <span className="block text-xs text-muted-foreground">Some dos atalhos, mas o histórico fica</span>
        </label>
        <Switch id="a-archived" checked={archived} onCheckedChange={setArchived} />
      </div>
      <Button type="submit" size="lg" className="w-full">
        Salvar
      </Button>
      {account && (
        <DangerZone
          label={account.name}
          onDelete={() => {
            del.mutate(account.id)
            toast(`${account.name} excluída`)
            onDone()
          }}
        />
      )}
    </form>
  )
}
