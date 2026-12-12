import { Routes, Route } from 'react-router-dom'
import AppLayout from './layouts/AppLayout'
import Dashboard from './pages/Dashboard'
import { Projects, Dependencies, Vulnerabilities, ScanHistory, SettingsPage } from './pages/OtherPages'
export default function App(){return <Routes><Route element={<AppLayout/>}><Route index element={<Dashboard/>}/><Route path="projects" element={<Projects/>}/><Route path="dependencies" element={<Dependencies/>}/><Route path="vulnerabilities" element={<Vulnerabilities/>}/><Route path="scans" element={<ScanHistory/>}/><Route path="settings" element={<SettingsPage/>}/><Route path="*" element={<Dashboard/>}/></Route></Routes>}
