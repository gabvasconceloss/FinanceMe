import { formatBRL } from '@/domain/money'

interface Item {
  name?: string | number
  value?: number | string | readonly (number | string)[]
  color?: string
  dataKey?: string | number | ((...args: never[]) => unknown)
}

/** Tooltip dos gráficos: textos em cores de texto; a cor da série só no marcador */
export function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: readonly Item[]
  label?: string | number
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="min-w-36 rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lift">
      {label != null && <p className="mb-1 font-semibold">{label}</p>}
      <ul className="space-y-0.5">
        {payload.map((p, i) => (
          <li key={i} className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: p.color }} />
            <span className="flex-1 text-muted-foreground">{p.name}</span>
            <span className="font-medium tabular">{formatBRL(Number(p.value))}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
