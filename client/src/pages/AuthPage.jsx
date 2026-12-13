import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ShieldCheck, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getApiError } from '../services/api'

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (new TextEncoder().encode(form.password).length > 72) {
      setError('Password must be no longer than 72 UTF-8 bytes.')
      return
    }
    setSubmitting(true)
    try {
      if (isRegister) await register(form)
      else await login({ email: form.email, password: form.password })
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="auth-page"><section className="auth-card"><Link to="/login" className="auth-brand"><span className="brand-mark"><ShieldCheck size={21}/></span><span>Dependency<span className="brand-light">Guard</span></span></Link><div className="auth-heading"><h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1><p>{isRegister ? 'Start keeping your dependencies secure.' : 'Sign in to continue to your workspace.'}</p></div>
    <form className="auth-form" onSubmit={handleSubmit}>
      {isRegister && <label>Full name<input autoComplete="name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Jordan Davis" required minLength={2} maxLength={80}/></label>}
      <label>Email address<input type="email" autoComplete="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com" required maxLength={254}/></label>
      <label>Password<div className="password-field"><input type={showPassword?'text':'password'} autoComplete={isRegister?'new-password':'current-password'} value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder={isRegister?'At least 8 characters':'Enter your password'} required minLength={isRegister?8:undefined}/><button type="button" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>{isRegister&&<small className="password-hint">Use at least 8 characters (maximum 72 UTF-8 bytes).</small>}</label>
      {error && <div role="alert" className="auth-error">{error}</div>}
      <button className="button-primary auth-submit" disabled={submitting}>{submitting&&<LoaderCircle className="spinner" size={16}/>} {isRegister?'Create account':'Sign in'}</button>
    </form><div className="auth-switch">{isRegister?'Already have an account?':'New to DependencyGuard?'} <Link to={isRegister?'/login':'/register'}>{isRegister?'Sign in':'Create an account'}</Link></div><div className="auth-secure"><ShieldCheck size={14}/> Your account is protected with secure authentication</div>
  </section><footer className="auth-footer">DependencyGuard <span>·</span> Secure dependency monitoring</footer></main>
}
