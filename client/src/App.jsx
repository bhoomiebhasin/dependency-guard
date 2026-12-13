import { Routes, Route } from 'react-router-dom'
import AppLayout from './layouts/AppLayout'
import Dashboard from './pages/Dashboard'
import { Dependencies, Vulnerabilities, ScanHistory, SettingsPage } from './pages/OtherPages'
import ProjectsPage from './pages/ProjectsPage'
import ProjectDetailsPage from './pages/ProjectDetailsPage'
import AuthPage from './pages/AuthPage'
import { ProtectedRoute, PublicOnlyRoute } from './components/AuthRoutes'
export default function App(){return <Routes><Route element={<PublicOnlyRoute/>}><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/></Route><Route element={<ProtectedRoute/>}><Route element={<AppLayout/>}><Route index element={<Dashboard/>}/><Route path="projects" element={<ProjectsPage/>}/><Route path="projects/:id" element={<ProjectDetailsPage/>}/><Route path="dependencies" element={<Dependencies/>}/><Route path="vulnerabilities" element={<Vulnerabilities/>}/><Route path="scans" element={<ScanHistory/>}/><Route path="settings" element={<SettingsPage/>}/></Route></Route><Route path="*" element={<AuthPage mode="login"/>}/></Routes>}
