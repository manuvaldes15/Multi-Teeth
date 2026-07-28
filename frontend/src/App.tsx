import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './stores/authStore'
import { useThemeStore } from './stores/themeStore'
import { PageLoader } from './components/ui/misc'
import { ToastContainer } from './components/ui/toast'
import { AppLayout } from './components/Layout/AppLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { GuestPage } from './pages/GuestPage'
import { DashboardPage } from './pages/DashboardPage'
import { ProfilePage } from './pages/ProfilePage'
import { UsersPage } from './pages/admin/UsersPage'
import { RolesPage } from './pages/admin/RolesPage'
import { AuditPage } from './pages/admin/AuditPage'
import { ClinicsPage } from './pages/admin/ClinicsPage'
import { PatientsPage } from './pages/clinic/PatientsPage'
import { PatientDetailPage } from './pages/clinic/PatientDetailPage'
import { OdontogramPage } from './pages/clinic/OdontogramPage'
import { TreatmentsCatalogPage } from './pages/clinic/TreatmentsCatalogPage'
import { AppointmentsPage } from './pages/clinic/AppointmentsPage'
import { SettingsPage } from './pages/SettingsPage'
import { PortalHomePage } from './pages/portal/PortalHomePage'
import { PortalPatientPage } from './pages/portal/PortalPatientPage'

function GuestOnly({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  return user ? <Navigate to="/app" replace /> : <>{children}</>
}

export default function App() {
  const { hydrate, initialized } = useAuthStore()
  const initTheme = useThemeStore((s) => s.init)

  useEffect(() => {
    initTheme()
    void hydrate()
  }, [hydrate, initTheme])

  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <PageLoader />
      </div>
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<GuestPage />} />
        <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
        <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route path="/app" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route index element={<DashboardPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="patients" element={<ProtectedRoute permission="patients.view"><PatientsPage /></ProtectedRoute>} />
          <Route path="patients/:id" element={<ProtectedRoute permission="patients.view"><PatientDetailPage /></ProtectedRoute>} />
          <Route path="patients/:id/odontograma" element={<ProtectedRoute permission="odontogram.view"><OdontogramPage /></ProtectedRoute>} />
          <Route path="treatments" element={<ProtectedRoute permission="treatments.manage"><TreatmentsCatalogPage /></ProtectedRoute>} />
          <Route path="appointments" element={<ProtectedRoute permission="appointments.view"><AppointmentsPage /></ProtectedRoute>} />
          <Route path="clinics" element={<ProtectedRoute permission="clinics.manage"><ClinicsPage /></ProtectedRoute>} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="portal" element={<ProtectedRoute permission="portal.view"><PortalHomePage /></ProtectedRoute>} />
          <Route path="portal/:id" element={<ProtectedRoute permission="portal.view"><PortalPatientPage /></ProtectedRoute>} />
          <Route path="users" element={<ProtectedRoute permission="users.view"><UsersPage /></ProtectedRoute>} />
          <Route path="roles" element={<ProtectedRoute permission="roles.view"><RolesPage /></ProtectedRoute>} />
          <Route path="audit" element={<ProtectedRoute permission="audit.view"><AuditPage /></ProtectedRoute>} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  )
}
