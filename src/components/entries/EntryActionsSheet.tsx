import { useState, type ReactNode } from 'react'
import { ArrowRightToLine, CircleCheck, CircleDot, Copy, HandCoins, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/money/MoneyInput'
import type { EntryActions } from './useEntryActions'
import { formatBRL } from '@/domain/money'
import { monthLabel } from '@/domain/months'
import type { Entry } from '@/domain/types'
import { cn } from '@/lib/utils'

export function EntryActionsSheet({
  entry,
  onClose,
  actions,
}: {
  entry: Entry | null
  onClose: () => void
  actions: EntryActions
}) {
  return (
    <Drawer open={!!entry} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent>
        {entry && <Body key={entry.id} entry={entry} onClose={onClose} actions={actions} />}
      </DrawerContent>
    </Drawer>
  )
}

function Body({ entry, onClose, actions }: { entry: Entry; onClose: () => void; actions: EntryActions }) {
  const [step, setStep] = useState<'menu' | 'partial'>('menu')
  const [value, setValue] = useState<number | null>(entry.status === 'pendente' ? null : entry.settled_amount)
  const income = entry.type === 'receita'
  const done = entry.status === 'concluido'
  const run = (fn: () => void) => () => {
    onClose()
    // deixa o sheet fechar antes do toast
    window.setTimeout(fn, 120)
  }

  return (
    <div className="mx-auto w-full max-w-lg px-2 pb-4">
      <DrawerHeader className="text-left">
        <DrawerTitle className="truncate text-base">{entry.description || '(sem descrição)'}</DrawerTitle>
        <DrawerDescription>
          {monthLabel(entry.month)} · {entry.amount == null ? 'valor a definir' : formatBRL(entry.amount)}
          {entry.status === 'parcial' && ` · ${income ? 'recebido' : 'pago'} ${formatBRL(entry.settled_amount)}`}
        </DrawerDescription>
      </DrawerHeader>

      {step === 'menu' ? (
        <ul className="flex flex-col px-2">
          <Item
            icon={done ? <RotateCcw /> : <CircleCheck />}
            onClick={run(() => actions.toggle(entry))}
            tone={done ? undefined : income ? 'income' : 'expense'}
          >
            {done ? 'Voltar para pendente' : income ? 'Marcar como recebido' : 'Marcar como pago'}
          </Item>
          {entry.amount != null && (
            <Item icon={<HandCoins />} onClick={() => setStep('partial')}>
              {entry.status !== 'pendente'
                ? income
                  ? 'Corrigir valor recebido'
                  : 'Corrigir valor pago'
                : income
                  ? 'Recebi parte'
                  : 'Paguei parte'}
            </Item>
          )}
          <Item icon={<Pencil />} onClick={run(() => actions.edit(entry))}>
            Editar
          </Item>
          <Item icon={<ArrowRightToLine />} onClick={run(() => actions.moveToNextMonth(entry))}>
            Mover para o próximo mês
          </Item>
          <Item icon={<Copy />} onClick={run(() => actions.duplicate(entry))}>
            Duplicar
          </Item>
          <Item icon={<Trash2 />} onClick={run(() => actions.remove(entry))} tone="danger">
            Excluir
          </Item>
        </ul>
      ) : (
        <form
          className="space-y-4 px-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (value == null) return
            onClose()
            window.setTimeout(() => actions.partial(entry, value), 120)
          }}
        >
          <label htmlFor="partial-value" className="text-sm font-medium">
            Quanto {income ? 'você recebeu' : 'você pagou'} até agora?
          </label>
          <MoneyInput id="partial-value" value={value} onChange={setValue} size="lg" autoFocus />
          <p className="text-xs text-muted-foreground">
            <CircleDot className="mr-1 inline size-3" aria-hidden />
            Total do item: {formatBRL(entry.amount)}. Se cobrir o total, fica concluído; com R$ 0,00 volta para
            pendente.
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setStep('menu')}>
              Voltar
            </Button>
            <Button type="submit" className="flex-1" disabled={value == null}>
              Salvar
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

function Item({
  icon,
  children,
  onClick,
  tone,
}: {
  icon: ReactNode
  children: ReactNode
  onClick: () => void
  tone?: 'income' | 'expense' | 'danger'
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium hover:bg-accent [&_svg]:size-5 [&_svg]:shrink-0',
          tone === 'income' && 'text-income-strong',
          tone === 'expense' && 'text-expense-strong',
          tone === 'danger' && 'text-destructive',
        )}
      >
        <span aria-hidden className={cn(!tone && 'text-muted-foreground')}>
          {icon}
        </span>
        {children}
      </button>
    </li>
  )
}
