import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import AppLayout from './layouts/AppLayout'
import { ProtectedRoute, PublicOnlyRoute } from './components/AuthRoutes'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'))
const ProjectDetailsPage = lazy(() => import('./pages/ProjectDetailsPage'))
const DependenciesPage = lazy(() => import('./pages/DependenciesPage'))
const VulnerabilitiesPage = lazy(() => import('./pages/VulnerabilitiesPage'))
const ScanHistoryPage = lazy(() => import('./pages/ScanHistoryPage'))
const AuthPage = lazy(() => import('./pages/AuthPage'))
const SettingsPage = lazy(() => import('./pages/OtherPages').then((module) => ({ default: module.SettingsPage })))

export default function App() {
  return <Suspense fallback={<div className="auth-loading">Loading page…</div>}>
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailsPage />} />
          <Route path="dependencies" element={<DependenciesPage />} />
          <Route path="vulnerabilities" element={<VulnerabilitiesPage />} />
          <Route path="scans" element={<ScanHistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<AuthPage mode="login" />} />
    </Routes>
  </Suspense>
}
