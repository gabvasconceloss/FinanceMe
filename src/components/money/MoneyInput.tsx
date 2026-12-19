import { forwardRef } from 'react'
import { formatNumberBR } from '@/domain/money'
import { cn } from '@/lib/utils'

/**
 * Campo de valor estilo app de banco: os dígitos entram pela direita
 * (digitar 1 2 3 4 → 12,34). Vazio = null ("valor a definir").
 */
export const MoneyInput = forwardRef<
  HTMLInputElement,
  {
    value: number | null
    onChange: (v: number | null) => void
    id?: string
    size?: 'lg' | 'md'
    className?: string
    autoFocus?: boolean
    'aria-label'?: string
    'aria-describedby'?: string
    'aria-invalid'?: boolean
    placeholder?: string
  }
>(function MoneyInput({ value, onChange, size = 'md', className, placeholder = '0,00', ...rest }, ref) {
  const display = value == null ? '' : formatNumberBR(value)
  return (
    <div className={cn('relative flex items-baseline', className)}>
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute left-0 font-medium text-muted-foreground',
          size === 'lg' ? 'top-1/2 -translate-y-1/2 text-2xl' : 'top-1/2 -translate-y-1/2 pl-3.5 text-sm',
        )}
      >
        R$
      </span>
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="next"
        value={display}
        placeholder={placeholder}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '')
          // apagar a partir de "0,00" volta para vazio; digitar 0 vale R$ 0,00 (não some)
          const erasingZero = value === 0 && Number(digits) === 0 && e.target.value.length < display.length
          onChange(digits && !erasingZero ? Number(digits) / 100 : null)
        }}
        onFocus={(e) => {
          const el = e.currentTarget
          requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length))
        }}
        className={cn(
          'w-full min-w-0 bg-transparent figure outline-none placeholder:text-muted-foreground/50',
          size === 'lg'
            ? 'h-16 pl-11 text-[2.6rem] leading-none font-medium tracking-tight'
            : 'h-11 rounded-xl border border-input bg-card pr-3.5 pl-11 text-base shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
        )}
        {...rest}
      />
    </div>
  )
})
