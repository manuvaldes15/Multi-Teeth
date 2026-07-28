import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

export function ProtectedRoute({ children, permission }: { children: ReactNode; permission?: string }) {
  const { user, hasPermission } = useAuthStore()

  if (!user) return <Navigate to="/login" replace />
  if (permission && !hasPermission(permission)) return <Navigate to="/app" replace />

  return <>{children}</>
}
