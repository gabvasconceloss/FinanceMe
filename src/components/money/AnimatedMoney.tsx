import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { formatBRL } from '@/domain/money'
import { cn } from '@/lib/utils'

/**
 * Valor em R$ que "conta" até o novo número quando muda.
 * O texto animado é aria-hidden; leitores de tela recebem só o valor final.
 */
export function AnimatedMoney({
  value,
  className,
  signed,
}: {
  value: number
  className?: string
  signed?: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const prev = useRef(value)
  const reduce = useReducedMotion()
  // texto inicial fixo: depois disso só o efeito mexe no DOM (React não re-renderiza o texto)
  const [initial] = useState(() => formatBRL(value, { signed }))

  useEffect(() => {
    const from = prev.current
    prev.current = value
    const el = ref.current
    if (!el) return
    if (reduce || from === value) {
      el.textContent = formatBRL(value, { signed })
      return
    }
    const controls = animate(from, value, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = formatBRL(v, { signed })
      },
    })
    return () => controls.stop()
  }, [value, reduce, signed])

  return (
    <span className={cn('tabular', className)}>
      <span ref={ref} aria-hidden>
        {initial}
      </span>
      <span className="sr-only">{formatBRL(value, { signed })}</span>
    </span>
  )
}

export function Money({
  value,
  className,
  signed,
}: {
  value: number | null | undefined
  className?: string
  signed?: boolean
}) {
  return <span className={cn('tabular whitespace-nowrap', className)}>{formatBRL(value, { signed })}</span>
}
