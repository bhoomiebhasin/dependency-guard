import { createContext, useContext, useEffect, useState } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/auth/profile').then(({ data }) => setUser(data.user)).catch(() => setUser(null)).finally(() => setLoading(false))
  }, [])

  async function login(credentials) {
    const { data } = await api.post('/auth/login', credentials)
    setUser(data.user)
    return data.user
  }

  async function register(details) {
    const { data } = await api.post('/auth/register', details)
    setUser(data.user)
    return data.user
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch {
      // Clear local auth state even if the server cannot be reached.
    } finally {
      setUser(null)
    }
  }

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}
