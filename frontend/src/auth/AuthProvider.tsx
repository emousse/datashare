import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { fetchCurrentUser, login as loginRequest, type Credentials, type User } from '../api/auth'
import { SESSION_EXPIRED_EVENT } from '../api/client'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'
import { clearToken, readToken, saveToken } from './tokenStorage'

/** Fournit l'état de connexion à toute l'application (à placer dans le routeur). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(readToken)
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(token ? 'checking' : 'anonymous')
  /** Vrai après une session refusée par l'API, jusqu'à la prochaine connexion. */
  const [sessionExpired, setSessionExpired] = useState(false)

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
    setSessionExpired(false)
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

  // Session refusée par l'API en cours d'utilisation (JWT expiré au bout d'1 h) :
  // on efface la session et on renvoie vers la connexion avec une explication,
  // puis retour à la page d'origine après reconnexion.
  // Ignoré pendant la vérification au chargement (« checking »), déjà gérée plus haut.
  const statusRef = useRef(status)
  statusRef.current = status
  useEffect(() => {
    const onSessionExpired = () => {
      if (statusRef.current !== 'authenticated') return
      clearToken()
      setSessionExpired(true)
      setToken(null)
      setUser(null)
      setStatus('anonymous')
      // Sur une page protégée, RequireAuth redirige aussi : le motif passe donc
      // par le contexte (sessionExpired), pas par l'état de navigation.
      void navigate('/login', { replace: true, state: { from: window.location.pathname } })
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired)
  }, [navigate])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, token, sessionExpired, login, logout }),
    [status, user, token, sessionExpired, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
