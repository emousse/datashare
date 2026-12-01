import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { fetchCurrentUser, login as loginRequest, type Credentials, type User } from '../api/auth'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'
import { clearToken, readToken, saveToken } from './tokenStorage'

/** Fournit l'état de connexion à toute l'application (à placer dans le routeur). */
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

  // Déconnexion en deux temps : retour à l'accueil, puis effacement de la
  // session une fois l'accueil affiché. Dans l'ordre inverse, une page protégée
  // (RequireAuth) verrait « déconnecté » et redirigerait vers /login.
  // L'état vit ici, dans un composant qui ne disparaît jamais : une mise en page
  // démontée pendant le changement de page ne peut pas « oublier » de déconnecter.
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [loggingOut, setLoggingOut] = useState(false)

  const logout = useCallback(() => {
    setLoggingOut(true)
    void navigate('/')
  }, [navigate])

  useEffect(() => {
    if (!loggingOut || pathname !== '/') return
    clearToken()
    setToken(null)
    setUser(null)
    setStatus('anonymous')
    setLoggingOut(false)
  }, [loggingOut, pathname])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, token, login, logout }),
    [status, user, token, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
