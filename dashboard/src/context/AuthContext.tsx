import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, setToken, getToken } from '../api/client'
import type { LoginResponse } from '../api/types'

/**
 * Local demo credentials. The admin backend still issues real tokens; this component just signs
 * in silently on page load so the user never sees a login screen. For a non-demo deployment,
 * put this back behind a real login form.
 */
const DEMO_USERNAME = 'admin'
const DEMO_PASSWORD = 'demo-admin-password-not-for-real-use'

interface AuthContextType {
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!getToken())

  useEffect(() => {
    if (isAuthenticated) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await api.post<LoginResponse>('/login', {
          username: DEMO_USERNAME,
          password: DEMO_PASSWORD,
        })
        if (cancelled) return
        setToken(res.token)
        setIsAuthenticated(true)
      } catch (err) {
        // Admin API not reachable yet, or demo credentials changed: keep retrying every 3 s.
        if (cancelled) return
        console.warn('Admin API sign-in failed, retrying in 3s:', err)
        setTimeout(() => setIsAuthenticated((prev) => prev), 3000)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  return (
    <AuthContext.Provider value={{ isAuthenticated }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
