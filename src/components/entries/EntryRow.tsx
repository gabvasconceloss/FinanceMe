import { useRef, useState } from 'react'
import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { CalendarClock, Check, CircleDashed, Ellipsis, MessageSquareText, Pencil, Repeat } from 'lucide-react'
import { CheckButton } from './CheckButton'
import type { EntryActions } from './useEntryActions'
import { formatBRL } from '@/domain/money'
import { formatDayShort, todayISO } from '@/domain/months'
import { dueInfo, dueLabel } from '@/domain/bills'
import type { Account, Entry } from '@/domain/types'
import { cn } from '@/lib/utils'
import { shortDescription } from '@/domain/naming'

const SWIPE = 84
const LONG_PRESS_MS = 480

export function EntryRow({
  entry,
  account,
  actions,
  onOpenMenu,
  showMonth,
  groupLabel,
}: {
  entry: Entry
  account?: Account | null
  actions: EntryActions
  onOpenMenu: (e: Entry) => void
  showMonth?: string
  /** nome do grupo (pessoa/conta) para encurtar a descrição */
  groupLabel?: string
}) {
  const done = entry.status === 'concluido'
  const partial = entry.status === 'parcial'
  const x = useMotionValue(0)
  const rightBg = useTransform(x, [0, SWIPE], [0, 1])
  const leftBg = useTransform(x, [-SWIPE, 0], [1, 0])
  const dragging = useRef(false)
  const pressTimer = useRef<number | null>(null)
  const pressStart = useRef<{ x: number; y: number } | null>(null)
  const [pressed, setPressed] = useState(false)

  const due = dueInfo(entry, account, todayISO())
  const income = entry.type === 'receita'

  const cancelPress = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current)
    pressTimer.current = null
    pressStart.current = null
    setPressed(false)
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    window.setTimeout(() => (dragging.current = false), 0)
    if (info.offset.x > SWIPE) actions.toggle(entry)
    else if (info.offset.x < -SWIPE) onOpenMenu(entry)
  }

  return (
    <div className="relative overflow-hidden">
      {/* fundos revelados pelo swipe */}
      <motion.div
        aria-hidden
        style={{ opacity: rightBg }}
        className={cn(
          'absolute inset-0 flex items-center pl-5',
          income ? 'bg-income text-card' : 'bg-expense text-card',
        )}
      >
        <Check className="size-5" strokeWidth={2.5} />
        <span className="ml-2 text-sm font-medium">{done ? 'Desfazer' : income ? 'Recebido' : 'Pago'}</span>
      </motion.div>
      <motion.div
        aria-hidden
        style={{ opacity: leftBg }}
        className="absolute inset-0 flex items-center justify-end bg-secondary pr-5 text-secondary-foreground"
      >
        <span className="mr-2 text-sm font-medium">Opções</span>
        <Pencil className="size-4" />
      </motion.div>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0.55, right: 0.55 }}
        dragSnapToOrigin
        style={{ x, touchAction: 'pan-y' }}
        onDragStart={() => {
          dragging.current = true
          cancelPress()
        }}
        onDragEnd={onDragEnd}
        onPointerDown={(ev) => {
          if (ev.pointerType === 'mouse' && ev.button !== 0) return
          pressStart.current = { x: ev.clientX, y: ev.clientY }
          setPressed(true)
          pressTimer.current = window.setTimeout(() => {
            pressTimer.current = null
            setPressed(false)
            try {
              navigator.vibrate?.(15)
            } catch {
              /* noop */
            }
            onOpenMenu(entry)
          }, LONG_PRESS_MS)
        }}
        onPointerMove={(ev) => {
          const s = pressStart.current
          if (s && Math.hypot(ev.clientX - s.x, ev.clientY - s.y) > 8) cancelPress()
        }}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(ev) => {
          ev.preventDefault()
          onOpenMenu(entry)
        }}
        className={cn(
          'relative flex min-h-[64px] items-center gap-2 bg-card py-2 pr-1 pl-3 select-none transition-[background-color]',
          pressed && 'bg-accent',
        )}
      >
        <CheckButton entry={entry} onToggle={() => actions.toggle(entry)} />

        <div className={cn('min-w-0 flex-1 transition-opacity', done && 'opacity-55')}>
          <p className={cn('truncate text-[15px] leading-snug font-medium', done && 'line-through decoration-1 decoration-muted-foreground/60')}>
            {shortDescription(entry.description, groupLabel) || '(sem descrição)'}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {showMonth && <span>{showMonth}</span>}
            {entry.installment_total && entry.installment_no ? (
              <span className="rounded-md bg-muted px-1.5 py-px font-medium tabular">
                {entry.installment_no}/{entry.installment_total}
              </span>
            ) : entry.series_id ? (
              <span className="flex items-center gap-1">
                <Repeat className="size-3" aria-hidden /> mensal
              </span>
            ) : null}
            {partial && entry.amount != null && (
              <span className="font-medium text-warning-strong">
                {formatBRL(entry.settled_amount)} de {formatBRL(entry.amount)}
              </span>
            )}
            {due && !done && (
              <span
                className={cn(
                  'flex items-center gap-1',
                  due.state === 'atrasada' && 'font-medium text-expense-strong',
                  due.state === 'vencendo' && 'font-medium text-warning-strong',
                )}
              >
                <CalendarClock className="size-3" aria-hidden />
                {formatDayShort(due.date)}
                {dueLabel(due) && ` · ${dueLabel(due)}`}
              </span>
            )}
            {entry.notes && (
              <span className="flex items-center gap-1" title={entry.notes}>
                <MessageSquareText className="size-3" aria-hidden />
                <span className="sr-only">Observação: {entry.notes}</span>
              </span>
            )}
          </div>
        </div>

        <div className={cn('shrink-0 text-right', done && 'opacity-55')}>
          {entry.amount == null ? (
            <span className="flex items-center gap-1 rounded-full bg-warning-soft px-2 py-1 text-xs font-medium text-warning-strong">
              <CircleDashed className="size-3" aria-hidden /> a definir
            </span>
          ) : (
            <span className="text-[15px] font-medium tabular">{formatBRL(entry.amount)}</span>
          )}
        </div>

        <button
          type="button"
          aria-label={`Opções de ${entry.description}`}
          onClick={(ev) => {
            ev.stopPropagation()
            if (!dragging.current) onOpenMenu(entry)
          }}
          onPointerDown={(ev) => ev.stopPropagation()}
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Ellipsis className="size-[18px]" />
        </button>
      </motion.div>
    </div>
  )
}
