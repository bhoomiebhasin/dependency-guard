import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="auth-loading">Loading your workspace…</div>
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location }} />
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth()
  if (loading) return <div className="auth-loading">Loading…</div>
  return user ? <Navigate to="/" replace /> : <Outlet />
}
