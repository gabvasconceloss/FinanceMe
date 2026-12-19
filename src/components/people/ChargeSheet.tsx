import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { KeyRound, MessageCircle, X } from 'lucide-react'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useSavePerson } from '@/data/hooks'
import { useProfile } from '@/data/profile'
import { Switch } from '@/components/ui/switch'
import { formatBRL, sumMoney } from '@/domain/money'
import { currentMonthKey, monthShort } from '@/domain/months'
import { remainingOf } from '@/domain/summary'
import { buildChargeMessage, normalizePhone, whatsappUrl } from '@/domain/whatsapp'
import type { Entry, Person } from '@/domain/types'

/** Cobrança pelo WhatsApp: escolhe os itens, edita a mensagem e abre o wa.me */
export function ChargeSheet({
  person,
  pending,
  open,
  onClose,
}: {
  person: Person
  pending: Entry[]
  open: boolean
  onClose: () => void
}) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()} repositionInputs={false}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
        {open && <ChargeBody person={person} pending={pending} onClose={onClose} />}
      </DrawerContent>
    </Drawer>
  )
}

function ChargeBody({ person, pending, onClose }: { person: Person; pending: Entry[]; onClose: () => void }) {
  const savePerson = useSavePerson()
  const now = currentMonthKey()
  // por padrão cobra o que já venceu (até o mês atual); se não houver, tudo
  const [selected, setSelected] = useState<Set<string>>(() => {
    const due = pending.filter((e) => e.month <= now)
    return new Set((due.length ? due : pending).map((e) => e.id))
  })
  const items = useMemo(
    () =>
      pending
        .filter((e) => selected.has(e.id))
        .map((e) => ({ description: e.description, month: e.month, remaining: remainingOf(e) })),
    [pending, selected],
  )
  const { profile } = useProfile()
  const [withPix, setWithPix] = useState(true)
  const { pix_key, pix_holder } = profile
  const auto = useMemo(
    () => buildChargeMessage(person.name, items, withPix && pix_key ? { key: pix_key, holder: pix_holder } : null),
    [person.name, items, withPix, pix_key, pix_holder],
  )
  const [edited, setEdited] = useState<string | null>(null)
  const message = edited ?? auto
  const [phone, setPhone] = useState(person.phone ?? '')
  const total = sumMoney(items.map((i) => i.remaining))

  const toggle = (id: string) => {
    setEdited(null)
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
      <div className="flex items-center justify-between px-5 pt-3">
        <DrawerTitle className="text-lg font-semibold">Cobrar {person.name}</DrawerTitle>
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={onClose}>
          <X />
        </Button>
      </div>
      <DrawerDescription className="sr-only">Escolha os itens, revise a mensagem e abra o WhatsApp</DrawerDescription>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-2 pb-4">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Itens em aberto</legend>
          <ul className="divide-y rounded-2xl border">
            {pending.map((e) => (
              <li key={e.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2">
                  <input
                    type="checkbox"
                    className="size-5 accent-[var(--income)]"
                    checked={selected.has(e.id)}
                    onChange={() => toggle(e.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{e.description}</span>
                    <span className="block text-xs text-muted-foreground">{monthShort(e.month)}</span>
                  </span>
                  <span className="text-sm font-medium tabular">{formatBRL(remainingOf(e))}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-right text-sm">
            Total selecionado: <span className="font-semibold tabular">{formatBRL(total)}</span>
          </p>
        </fieldset>

        {profile.pix_key ? (
          <div className="flex min-h-12 items-center gap-3 rounded-2xl border px-3 py-2">
            <KeyRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <label htmlFor="charge-pix" className="min-w-0 flex-1 text-sm">
              <span className="block font-medium">Incluir chave Pix</span>
              <span className="block truncate text-xs text-muted-foreground">{profile.pix_key}</span>
            </label>
            <Switch
              id="charge-pix"
              checked={withPix}
              onCheckedChange={(v) => {
                setWithPix(v)
                setEdited(null)
              }}
            />
          </div>
        ) : (
          <Link
            to="/ajustes#pix"
            onClick={onClose}
            className="flex min-h-12 items-center gap-3 rounded-2xl border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-accent/50"
          >
            <KeyRound className="size-4 shrink-0" aria-hidden />
            <span className="flex-1">Cadastre sua chave Pix em Ajustes para ela ir junto na mensagem</span>
          </Link>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="charge-msg">Mensagem</Label>
          <Textarea id="charge-msg" rows={9} value={message} onChange={(e) => setEdited(e.target.value)} />
          {edited !== null && (
            <button type="button" className="min-h-11 text-xs font-medium text-muted-foreground underline" onClick={() => setEdited(null)}>
              Voltar ao texto automático
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="charge-phone">WhatsApp de {person.name}</Label>
          <Input
            id="charge-phone"
            type="tel"
            inputMode="tel"
            placeholder="(91) 98888-7777"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          {!normalizePhone(phone) && (
            <p className="text-xs text-muted-foreground">Sem número: o WhatsApp abre para você escolher o contato.</p>
          )}
        </div>
      </div>

      <div className="border-t bg-card px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          size="lg"
          className="w-full"
          disabled={!items.length || !message.trim()}
          onClick={() => {
            if (phone.trim() !== (person.phone ?? '')) savePerson.mutate({ ...person, phone: phone.trim() || null })
            window.open(whatsappUrl(phone, message), '_blank', 'noopener,noreferrer')
            onClose()
          }}
        >
          <MessageCircle aria-hidden /> Abrir no WhatsApp
        </Button>
      </div>
    </div>
  )
}
