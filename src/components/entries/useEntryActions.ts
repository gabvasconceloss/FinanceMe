import { toast } from 'sonner'
import { useDeleteEntries, useInsertEntries, useUpdateEntry } from '@/data/hooks'
import { partialPatch, togglePatch } from '@/domain/entryOps'
import { formatBRL } from '@/domain/money'
import { addMonths, monthShort, shiftDateMonths, todayISO } from '@/domain/months'
import type { Entry } from '@/domain/types'
import { useUI } from '@/app/ui'

const UNDO_MS = 5000

const haptic = () => {
  try {
    navigator.vibrate?.(12)
  } catch {
    /* sem suporte */
  }
}

export function useEntryActions() {
  const update = useUpdateEntry()
  const insert = useInsertEntries()
  const del = useDeleteEntries()
  const { openQuickAdd, setActiveMonth } = useUI()

  const snapshotOf = (e: Entry) => ({
    status: e.status,
    settled_amount: e.settled_amount,
    settled_at: e.settled_at,
  })

  /** Toque no círculo: concluir / desfazer */
  function toggle(e: Entry) {
    if (e.amount == null && e.status !== 'concluido') {
      toast('Defina o valor antes de concluir', {
        action: { label: 'Definir', onClick: () => openQuickAdd({ entry: e }) },
      })
      return
    }
    const before = snapshotOf(e)
    const patch = togglePatch(e, todayISO())
    haptic()
    update.mutate({ id: e.id, patch })
    const done = patch.status === 'concluido'
    const verb = done ? (e.type === 'receita' ? 'Recebido' : 'Pago') : 'Voltou para pendente'
    toast.success(`${verb} · ${e.description}`, {
      description: done ? formatBRL(e.amount) : undefined,
      duration: UNDO_MS,
      action: { label: 'Desfazer', onClick: () => update.mutate({ id: e.id, patch: before }) },
    })
  }

  function partial(e: Entry, value: number) {
    const before = snapshotOf(e)
    const patch = partialPatch(e, value, todayISO())
    update.mutate({ id: e.id, patch })
    const verb = e.type === 'receita' ? 'Recebido' : 'Pago'
    toast.success(
      patch.status === 'parcial'
        ? `${verb} ${formatBRL(value)} de ${formatBRL(e.amount)}`
        : patch.status === 'pendente'
          ? `Voltou para pendente · ${e.description}`
          : `${verb} · ${e.description}`,
      { duration: UNDO_MS, action: { label: 'Desfazer', onClick: () => update.mutate({ id: e.id, patch: before }) } },
    )
  }

  function moveToNextMonth(e: Entry) {
    const before = { month: e.month, due_date: e.due_date }
    const month = addMonths(e.month, 1)
    update.mutate({ id: e.id, patch: { month, due_date: e.due_date ? shiftDateMonths(e.due_date, 1) : null } })
    toast.success(`Movido para ${monthShort(month)}`, {
      duration: UNDO_MS,
      action: { label: 'Desfazer', onClick: () => update.mutate({ id: e.id, patch: before }) },
    })
  }

  function duplicate(e: Entry) {
    const copy: Entry = {
      ...e,
      id: crypto.randomUUID(),
      status: 'pendente',
      settled_amount: 0,
      settled_at: null,
      series_id: null,
      sort_order: e.sort_order + 1,
    }
    delete copy.created_at
    delete copy.updated_at
    insert.mutate({ entries: [copy] })
    toast.success('Lançamento duplicado', {
      duration: UNDO_MS,
      action: { label: 'Desfazer', onClick: () => del.mutate([copy.id]) },
    })
  }

  function remove(e: Entry) {
    del.mutate([e.id])
    toast(`Excluído · ${e.description}`, {
      duration: UNDO_MS,
      action: {
        label: 'Desfazer',
        onClick: () => {
          const restored = { ...e }
          delete restored.created_at
          delete restored.updated_at
          insert.mutate({ entries: [restored] })
          setActiveMonth(e.month)
        },
      },
    })
  }

  function edit(e: Entry) {
    openQuickAdd({ entry: e })
  }

  return { toggle, partial, moveToNextMonth, duplicate, remove, edit }
}

export type EntryActions = ReturnType<typeof useEntryActions>
