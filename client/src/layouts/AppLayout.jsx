import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ShieldCheck, LayoutDashboard, FolderKanban, Boxes, ShieldAlert, History, Settings, Search, Bell, Menu, X, ChevronDown, LogOut } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

const navItems = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'My Projects', to: '/projects', icon: FolderKanban },
  { label: 'Dependencies', to: '/dependencies', icon: Boxes },
  { label: 'Vulnerabilities', to: '/vulnerabilities', icon: ShieldAlert },
  { label: 'Scan History', to: '/scans', icon: History },
]
const titles = { '/': 'Dashboard', '/projects': 'My Projects', '/dependencies': 'Dependencies', '/vulnerabilities': 'Vulnerabilities', '/scans': 'Scan History', '/settings': 'Settings' }

export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return <div className="app-shell">
    {open && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setOpen(false)} />}
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="brand"><span className="brand-mark"><ShieldCheck size={21} /></span><span>Dependency<span className="brand-light">Guard</span></span><button className="icon-btn sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">{navItems.map(({ label, to, icon: Icon }) => <NavLink key={to} end={to === '/'} to={to} onClick={() => setOpen(false)} className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}><Icon size={18}/><span>{label}</span>{label === 'Vulnerabilities' && <span className="nav-count">3</span>}</NavLink>)}</nav>
      <div className="sidebar-bottom"><NavLink to="/settings" onClick={() => setOpen(false)} className={({isActive})=>`nav-link ${isActive ? 'active' : ''}`}><Settings size={18}/><span>Settings</span></NavLink><div className="plan-card"><div className="plan-title"><span className="plan-dot"/>Free plan</div><p>Upgrade for unlimited projects and automated scans.</p><button className="upgrade-btn">Explore plans <span>?</span></button></div><div className="sidebar-foot">DependencyGuard <span>v1.0.0</span></div></div>
    </aside>
    <section className="main-area"><header className="topbar"><button className="icon-btn menu-toggle" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20}/></button><div className="top-title">{titles[pathname] || 'Dashboard'}</div><div className="top-actions"><label className="search-box"><Search size={16}/><input placeholder="Search anything..."/><kbd>? K</kbd></label><button className="icon-btn notification" aria-label="Notifications"><Bell size={18}/><i/></button><div className="profile"><div className="avatar">{user?.name?.split(' ').map(part=>part[0]).slice(0,2).join('').toUpperCase()}</div><div className="profile-copy"><strong>{user?.name}</strong><span>{user?.email}</span></div><button className="icon-btn logout-button" onClick={async()=>{await logout();navigate('/login',{replace:true})}} aria-label="Log out" title="Log out"><LogOut size={16}/></button><ChevronDown size={15} className="profile-chevron"/></div></div></header><main className="content"><Outlet /></main></section>
  </div>
}
