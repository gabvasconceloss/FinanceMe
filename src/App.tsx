import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useAuth } from './app/auth'
import { isFirebaseConfigured } from './lib/firebase'
import { AppShell } from './components/layout/AppShell'
import { PageSkeleton } from './components/common/States'
import LoginPage from './pages/LoginPage'
import SetupMissingPage from './pages/SetupMissingPage'
import MonthPage from './pages/MonthPage'

const PeoplePage = lazy(() => import('./pages/PeoplePage'))
const PersonPage = lazy(() => import('./pages/PersonPage'))
const BillsPage = lazy(() => import('./pages/BillsPage'))
const SummaryPage = lazy(() => import('./pages/SummaryPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const ImportPage = lazy(() => import('./pages/ImportPage'))
const UsersPage = lazy(() => import('./pages/UsersPage'))
const AccessPage = lazy(() => import('./pages/AccessPage'))

export function App() {
  const { user, loading, access, isAdmin } = useAuth()

  const skeleton = (
    <div className="mx-auto max-w-3xl px-4">
      <PageSkeleton />
    </div>
  )

  if (!isFirebaseConfigured) return <SetupMissingPage />
  if (loading) return skeleton
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    )
  }

  // conta nova só entra depois que o administrador liberar
  if (access === 'checking') return skeleton
  if (access === 'pending' || access === 'blocked' || access === 'error')
    return (
      <Suspense fallback={skeleton}>
        <AccessPage state={access} />
      </Suspense>
    )

  return (
    <Suspense fallback={<PageSkeleton />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<MonthPage />} />
          <Route path="pessoas" element={<PeoplePage />} />
          <Route path="pessoas/:id" element={<PersonPage />} />
          <Route path="faturas" element={<BillsPage />} />
          <Route path="resumo" element={<SummaryPage />} />
          <Route path="ajustes" element={<SettingsPage />} />
          <Route path="ajustes/importar" element={<ImportPage />} />
          {isAdmin && <Route path="ajustes/usuarios" element={<UsersPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
