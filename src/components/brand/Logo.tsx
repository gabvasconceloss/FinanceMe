import { cn } from '@/lib/utils'

/** Marca do "Caixa": um C (de caixa) que guarda uma moeda esmeralda. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      className={cn('size-9 shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <rect width="512" height="512" rx="120" fill="#1f4a40" />
      <path
        d="M354.05 338.28A128 128 0 1 1 354.05 173.72"
        fill="none"
        stroke="#f6f2ea"
        strokeWidth="64"
        strokeLinecap="round"
      />
      <circle cx="386" cy="256" r="34" fill="#34d399" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight">Caixa</span>
    </span>
  )
}
