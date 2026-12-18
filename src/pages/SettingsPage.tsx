import { Link } from 'react-router'
import { ChevronRight, LogOut, Monitor, Moon, Sun, Upload } from 'lucide-react'
import { PageHeader } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/app/auth'
import { useTheme, type ThemeChoice } from '@/app/theme'
import { Segmented } from '@/components/common/Segmented'

const THEMES: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
]

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { signOut, user } = useAuth()
  return (
    <div className="space-y-6">
      <PageHeader title="Ajustes" subtitle={user?.email} />
      <Link
        to="/ajustes/importar"
        className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-5 py-3 shadow-soft hover:bg-accent/50"
      >
        <Upload className="size-5 text-muted-foreground" aria-hidden />
        <span className="flex-1">
          <span className="block text-sm font-semibold">Importar</span>
          <span className="block text-xs text-muted-foreground">Planilha (.xlsx) ou seed (.json)</span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
      <section className="space-y-3 rounded-2xl border bg-card p-5 shadow-soft">
        <h2 className="text-sm font-semibold">Tema</h2>
        <Segmented
          label="Tema"
          value={theme}
          onChange={setTheme}
          options={THEMES.map((t) => ({
            value: t.value,
            label: (
              <>
                <t.icon className="size-4" aria-hidden /> {t.label}
              </>
            ),
          }))}
        />
      </section>
      <Button variant="outline" className="w-full" onClick={signOut}>
        <LogOut aria-hidden /> Sair
      </Button>
    </div>
  )
}
