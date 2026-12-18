import { initials } from '@/domain/naming'
import { cn } from '@/lib/utils'

/** Bolinha com iniciais na cor da pessoa/conta */
export function Avatar({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tracking-wide text-white',
        className,
      )}
      style={{ backgroundColor: color }}
    >
      {initials(name)}
    </span>
  )
}
