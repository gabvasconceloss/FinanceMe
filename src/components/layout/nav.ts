import { CalendarDays, ChartColumn, CreditCard, Settings2, Users, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Mês', icon: CalendarDays, end: true },
  { to: '/pessoas', label: 'Pessoas', icon: Users },
  { to: '/faturas', label: 'Faturas', icon: CreditCard },
  { to: '/resumo', label: 'Resumo', icon: ChartColumn },
  { to: '/ajustes', label: 'Ajustes', icon: Settings2 },
]
