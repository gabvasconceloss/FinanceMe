import { useId } from 'react'
import { cn } from '@/lib/utils'

/**
 * Marca do FinanceMe: um "F" claro sobre índigo, com o traço do meio em
 * esmeralda — o dinheiro entrando. Mesmo desenho de public/favicon.svg.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  const id = useId()
  return (
    <svg
      viewBox="0 0 512 512"
      className={cn('size-9 shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5b54ee" />
          <stop offset="1" stopColor="#2f2a8f" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="120" fill={`url(#${id}-bg)`} />
      <path d="M200 262H300" stroke="#34d399" strokeWidth="58" strokeLinecap="round" />
      <path d="M200 372V150H330" fill="none" stroke="#ffffff" strokeWidth="58" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight">
        Finance<span className="text-brand">Me</span>
      </span>
    </span>
  )
}
