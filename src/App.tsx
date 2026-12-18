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

export function App() {
  const { user, loading } = useAuth()

  if (!isFirebaseConfigured) return <SetupMissingPage />
  if (loading)
    return (
      <div className="mx-auto max-w-3xl px-4">
        <PageSkeleton />
      </div>
    )
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    )
  }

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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
