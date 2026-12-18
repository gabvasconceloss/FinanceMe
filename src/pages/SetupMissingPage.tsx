import { LogoMark } from '@/components/brand/Logo'

/** Mostrada quando o .env ainda não tem as chaves do Supabase */
export default function SetupMissingPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border bg-card p-6 shadow-soft">
        <LogoMark className="size-12" />
        <h1 className="mt-4 text-xl font-semibold">Falta configurar o Supabase</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Crie um arquivo <code className="rounded bg-muted px-1">.env</code> na raiz do projeto (copie do{' '}
          <code className="rounded bg-muted px-1">.env.example</code>) com{' '}
          <code className="rounded bg-muted px-1">VITE_SUPABASE_URL</code> e{' '}
          <code className="rounded bg-muted px-1">VITE_SUPABASE_ANON_KEY</code>, e reinicie o{' '}
          <code className="rounded bg-muted px-1">npm run dev</code>. Na Vercel, cadastre as mesmas variáveis em
          Settings → Environment Variables. O passo a passo está no README.
        </p>
      </div>
    </div>
  )
}
