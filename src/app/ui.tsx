import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { currentMonthKey } from '@/domain/months'
import type { Entry, EntryType, MonthKey } from '@/domain/types'

export interface QuickAddOptions {
  type?: EntryType
  month?: MonthKey
  personId?: string | null
  accountId?: string | null
  /** quando presente, o sheet abre em modo edição */
  entry?: Entry
}

interface UICtx {
  /** mês aberto na tela Mês (padrão do lançamento rápido) */
  activeMonth: MonthKey
  setActiveMonth: (m: MonthKey) => void
  quickAdd: { open: boolean; options: QuickAddOptions }
  openQuickAdd: (options?: QuickAddOptions) => void
  closeQuickAdd: () => void
}

const Ctx = createContext<UICtx | null>(null)

export function UIProvider({ children }: { children: ReactNode }) {
  const [activeMonth, setActiveMonth] = useState<MonthKey>(() => currentMonthKey())
  const [quickAdd, setQuickAdd] = useState<UICtx['quickAdd']>({ open: false, options: {} })

  const openQuickAdd = useCallback((options: QuickAddOptions = {}) => setQuickAdd({ open: true, options }), [])
  const closeQuickAdd = useCallback(() => setQuickAdd((s) => ({ ...s, open: false })), [])

  const value = useMemo(
    () => ({ activeMonth, setActiveMonth, quickAdd, openQuickAdd, closeQuickAdd }),
    [activeMonth, quickAdd, openQuickAdd, closeQuickAdd],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useUI() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useUI fora do UIProvider')
  return ctx
}
