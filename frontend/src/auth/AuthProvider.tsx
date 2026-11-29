import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchCurrentUser, login as loginRequest, type Credentials, type User } from '../api/auth'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'
import { clearToken, readToken, saveToken } from './tokenStorage'

/** Fournit l'état de connexion à toute l'application. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(readToken)
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(token ? 'checking' : 'anonymous')

  // Au chargement : un JWT est-il déjà enregistré et toujours valide ?
  useEffect(() => {
    const stored = readToken()
    if (!stored) return

    let cancelled = false
    fetchCurrentUser(stored)
      .then((current) => {
        if (cancelled) return
        setUser(current)
        setStatus('authenticated')
      })
      .catch(() => {
        // JWT expiré ou invalide : on repart déconnecté.
        if (cancelled) return
        clearToken()
        setToken(null)
        setStatus('anonymous')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (credentials: Credentials) => {
    const response = await loginRequest(credentials)
    saveToken(response.accessToken)
    setToken(response.accessToken)
    setUser(response.user)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setToken(null)
    setUser(null)
    setStatus('anonymous')
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, token, login, logout }),
    [status, user, token, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
