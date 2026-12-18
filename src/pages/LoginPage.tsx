import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { motion } from 'motion/react'
import { LogoMark } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'
import { auth, friendlyError } from '@/lib/firebase'

const schema = z.object({
  email: z.email('Informe um e-mail válido'),
  password: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres'),
})
type FormValues = z.infer<typeof schema>

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setMessage(null)
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (error) {
      setMessage({ kind: 'error', text: friendlyError(error) })
    }
  })

  async function resetPassword() {
    const email = getValues('email')?.trim()
    if (!email) {
      setMessage({ kind: 'error', text: 'Digite seu e-mail acima e toque de novo em “Esqueci minha senha”.' })
      return
    }
    try {
      await sendPasswordResetEmail(auth, email)
      setMessage({ kind: 'info', text: 'Se esse e-mail tiver conta, você vai receber um link para criar uma nova senha.' })
    } catch (error) {
      setMessage({ kind: 'error', text: friendlyError(error) })
    }
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-10">
      {/* fundo: halo índigo da marca + um toque de esmeralda */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-48 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-brand/20 blur-3xl" />
        <div className="absolute -right-40 -bottom-48 size-[24rem] rounded-full bg-income/10 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="relative w-full max-w-sm"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <LogoMark className="size-16 rounded-[1.1rem] shadow-lift" />
          <h1 className="mt-5 text-3xl font-semibold tracking-tight">
            Finance<span className="text-brand">Me</span>
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Quanto você tem, quem te deve e o que falta pagar.</p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border bg-card p-6 shadow-soft">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="voce@exemplo.com"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email')}
            />
            {errors.email && (
              <p id="email-error" className="text-xs text-expense-strong">
                {errors.email.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Senha</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="pr-12"
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'password-error' : undefined}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {errors.password && (
              <p id="password-error" className="text-xs text-expense-strong">
                {errors.password.message}
              </p>
            )}
          </div>

          {message && (
            <p
              role={message.kind === 'error' ? 'alert' : 'status'}
              className={
                message.kind === 'error'
                  ? 'rounded-xl bg-expense-soft px-3 py-2 text-sm text-expense-strong'
                  : 'rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-strong'
              }
            >
              {message.text}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
            Entrar
          </Button>
        </form>

        <p className="mt-4 text-center">
          <button
            type="button"
            onClick={() => void resetPassword()}
            className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Esqueci minha senha
          </button>
        </p>
      </motion.div>
    </div>
  )
}
