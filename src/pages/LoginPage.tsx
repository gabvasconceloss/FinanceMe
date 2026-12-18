import { useState, type ComponentProps, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { motion } from 'motion/react'
import { LogoMark } from '@/components/brand/Logo'
import { Segmented } from '@/components/common/Segmented'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth'
import { auth, friendlyError } from '@/lib/firebase'
import { forgetSignupName, rememberSignupName } from '@/data/members'

type Mode = 'login' | 'signup'
type Message = { kind: 'error' | 'info'; text: string } | null

const email = z.email('Informe um e-mail válido')
const password = z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres')

const loginSchema = z.object({ email, password })
const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe seu nome').max(80, 'Nome muito longo'),
    email,
    password,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'As senhas não são iguais' })

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [message, setMessage] = useState<Message>(null)

  function switchMode(m: Mode) {
    setMode(m)
    setMessage(null)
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

        <div className="rounded-2xl border bg-card p-6 shadow-soft">
          <Segmented
            label="Entrar ou criar conta"
            value={mode}
            onChange={switchMode}
            className="mb-5"
            options={[
              { value: 'login', label: 'Entrar' },
              { value: 'signup', label: 'Criar conta' },
            ]}
          />
          {mode === 'login' ? (
            <LoginForm message={message} setMessage={setMessage} />
          ) : (
            <SignupForm message={message} setMessage={setMessage} />
          )}
        </div>

        {mode === 'signup' && (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Contas novas precisam ser liberadas pelo administrador antes do primeiro uso.
          </p>
        )}
      </motion.div>
    </div>
  )
}

/* ───────────────────────── entrar */

function LoginForm({ message, setMessage }: { message: Message; setMessage: (m: Message) => void }) {
  const [showPassword, setShowPassword] = useState(false)
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) })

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
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field id="email" label="E-mail" error={errors.email?.message}>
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
      </Field>
      <Field id="password" label="Senha" error={errors.password?.message}>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          show={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          invalid={!!errors.password}
          {...register('password')}
        />
      </Field>

      <FormMessage message={message} />

      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
        Entrar
      </Button>
      <p className="text-center">
        <button
          type="button"
          onClick={() => void resetPassword()}
          className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Esqueci minha senha
        </button>
      </p>
    </form>
  )
}

/* ───────────────────────── criar conta */

function SignupForm({ message, setMessage }: { message: Message; setMessage: (m: Message) => void }) {
  const [showPassword, setShowPassword] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signupSchema>>({ resolver: zodResolver(signupSchema) })

  const onSubmit = handleSubmit(async ({ name, email, password }) => {
    setMessage(null)
    try {
      // o pedido de acesso é gravado assim que a sessão abre (ver AuthProvider)
      rememberSignupName(name.trim())
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
      await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {})
    } catch (error) {
      forgetSignupName()
      setMessage({ kind: 'error', text: friendlyError(error) })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field id="name" label="Seu nome" error={errors.name?.message}>
        <Input
          id="name"
          autoComplete="name"
          autoCapitalize="words"
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'name-error' : undefined}
          {...register('name')}
        />
      </Field>
      <Field id="signup-email" label="E-mail" error={errors.email?.message}>
        <Input
          id="signup-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="voce@exemplo.com"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'signup-email-error' : undefined}
          {...register('email')}
        />
      </Field>
      <Field id="new-password" label="Senha" error={errors.password?.message} hint="Pelo menos 6 caracteres">
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          show={showPassword}
          onToggle={() => setShowPassword((v) => !v)}
          invalid={!!errors.password}
          {...register('password')}
        />
      </Field>
      <Field id="confirm" label="Confirme a senha" error={errors.confirm?.message}>
        <Input
          id="confirm"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          aria-invalid={!!errors.confirm}
          aria-describedby={errors.confirm ? 'confirm-error' : undefined}
          {...register('confirm')}
        />
      </Field>

      <FormMessage message={message} />

      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
        Criar conta
      </Button>
    </form>
  )
}

/* ───────────────────────── peças */

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string
  label: string
  error?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-expense-strong">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

function PasswordInput({
  show,
  onToggle,
  invalid,
  id,
  ...props
}: ComponentProps<typeof Input> & { show: boolean; onToggle: () => void; invalid: boolean }) {
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        className="pr-12"
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-error` : undefined}
        {...props}
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

function FormMessage({ message }: { message: Message }) {
  if (!message) return null
  return (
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
  )
}
