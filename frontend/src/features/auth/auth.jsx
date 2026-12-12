import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../../lib/api'

const Ctx = createContext(null)

export function AuthProvider({ children }) {
  const [me, setMe] = useState(undefined) // undefined = loading, null = signed out
  const [error, setError] = useState(null)
  const refresh = useCallback(() => api('/api/auth/me').then((d) => { setError(null); setMe(d.authenticated ? d : null) })
    .catch((e) => { setError(e); setMe(null) }), [])
  useEffect(() => { api('/api/auth/csrf').catch(() => {}).finally(refresh) }, [refresh])
  const login = async (username, password) => { const d = await api('/api/auth/login', { method: 'POST', body: { username, password } }); setMe({ authenticated: true, ...d }); return d }
  const logout = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); setMe(null) }
  return <Ctx.Provider value={{ me, login, logout, refresh, error }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
export const homeFor = (role) => ({ student: '/student', mentor: '/mentor', placement: '/placement', admin: '/admin' }[role] || '/login')
