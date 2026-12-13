import { PageHeader, SectionTitle } from '../components/UI'
import { useAuth } from '../context/AuthContext'

export function SettingsPage() {
  const { user } = useAuth()

  return <>
    <PageHeader eyebrow="PREFERENCES" title="Settings" description="Review your account information and workspace preferences." />
    <div className="settings-layout">
      <aside className="panel settings-nav">
        <a className="selected" href="#profile">Profile</a>
        <a href="#appearance">Appearance</a>
        <a href="#account">Account</a>
      </aside>
      <div className="settings-main">
        <section id="profile" className="panel settings-section">
          <SectionTitle title="Profile information" detail="Account details used by DependencyGuard." />
          <div className="settings-profile">
            <div className="avatar big">{user?.name?.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div>
            <div><b>{user?.name || 'Your profile'}</b><span>{user?.email}</span></div>
          </div>
          <label className="form-field">Display name<input value={user?.name || ''} readOnly /></label>
          <label className="form-field">Email address<input value={user?.email || ''} readOnly /></label>
          <p className="settings-note">Profile editing and photo uploads are not available yet.</p>
        </section>
        <section id="appearance" className="panel settings-section">
          <SectionTitle title="Appearance" detail="Current workspace appearance." />
          <div className="preference-row"><div><b>Dark theme</b><span>Dark mode is currently the only available theme.</span></div><span className="theme-current">Active</span></div>
        </section>
        <section id="account" className="panel settings-section">
          <SectionTitle title="Account" detail="Authentication and session information." />
          <div className="preference-row"><div><b>Session security</b><span>Your session uses a signed HTTP-only cookie.</span></div><span className="theme-current">Enabled</span></div>
        </section>
      </div>
    </div>
  </>
}
