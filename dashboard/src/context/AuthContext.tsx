import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import { api, setToken, getToken } from '../api/client'
import type { LoginResponse } from '../api/types'

interface AuthContextType {
  isAuthenticated: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!getToken())

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.post<LoginResponse>('/login', { username, password })
    setToken(res.token)
    setIsAuthenticated(true)
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setIsAuthenticated(false)
  }, [])

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
