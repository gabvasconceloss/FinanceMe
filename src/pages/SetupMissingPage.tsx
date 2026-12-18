import { LogoMark } from '@/components/brand/Logo'

/** Mostrada quando o .env ainda não tem a configuração do Firebase */
export default function SetupMissingPage() {
  const code = 'rounded bg-muted px-1'
  return (
    <div className="flex min-h-dvh items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border bg-card p-6 shadow-soft">
        <LogoMark className="size-12" />
        <h1 className="mt-4 text-xl font-semibold">Falta configurar o Firebase</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Crie um arquivo <code className={code}>.env</code> na raiz do projeto (copie do{' '}
          <code className={code}>.env.example</code>) com as variáveis <code className={code}>VITE_FIREBASE_…</code> e
          reinicie o <code className={code}>npm run dev</code>. Na Vercel, cadastre as mesmas variáveis em Settings →
          Environment Variables. O passo a passo está no README.
        </p>
      </div>
    </div>
  )
}
