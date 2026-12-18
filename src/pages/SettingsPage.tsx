import { LogOut, Monitor, Moon, Sun } from 'lucide-react'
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
