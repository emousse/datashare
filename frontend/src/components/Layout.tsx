import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import Button from './Button'
import styles from './Layout.module.css'

/** Structure commune à toutes les pages : en-tête, contenu, pied de page. */
export default function Layout() {
  const { status, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [loggingOut, setLoggingOut] = useState(false)

  // Déconnexion en deux temps : on va d'abord à l'accueil, puis on se
  // déconnecte une fois l'accueil affiché. Dans l'ordre inverse, la page
  // protégée (RequireAuth) verrait « déconnecté » et redirigerait vers /login.
  const handleLogout = () => {
    setLoggingOut(true)
    void navigate('/')
  }

  useEffect(() => {
    if (loggingOut && pathname === '/') {
      logout()
      setLoggingOut(false)
    }
  }, [loggingOut, pathname, logout])

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <Link to="/" className={styles.logo}>
          DataShare
        </Link>
        <nav aria-label="Compte">
          {status === 'authenticated' ? (
            <div className={styles.actions}>
              <Button to="/mon-espace" variant="dark">
                Mon espace
              </Button>
              <Button variant="dark" onClick={handleLogout}>
                Déconnexion
              </Button>
            </div>
          ) : (
            <Button to="/login" variant="dark">
              Se connecter
            </Button>
          )}
        </nav>
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.bar}>
        <p className={styles.copyright}>
          Copyright DataShare<sup>©</sup> 2025
        </p>
      </footer>
    </div>
  )
}
