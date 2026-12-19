import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RoleProvider } from './features/role/RoleContext'
import { OrganizationProvider } from './features/organizations/OrganizationContext'
import { AppShell } from './components/layout/AppShell'
import { ErrorBoundary } from './components/ErrorBoundary'
import { DashboardPage } from './pages/DashboardPage'
import { RequestsPage } from './pages/RequestsPage'
import { NewRequestPage } from './pages/NewRequestPage'
import { MatchesPage } from './pages/MatchesPage'
import { InventoryPage } from './pages/InventoryPage'
import { ReservationsPage } from './pages/ReservationsPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { SettingsPage } from './pages/SettingsPage'
import { NotFoundPage } from './pages/NotFoundPage'

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <RoleProvider>
          <OrganizationProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/requests" element={<RequestsPage />} />
                <Route path="/requests/new" element={<NewRequestPage />} />
                <Route path="/matches" element={<MatchesPage />} />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/reservations" element={<ReservationsPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </OrganizationProvider>
        </RoleProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
