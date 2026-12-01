import { Link, Outlet } from 'react-router'
import { useAuth } from '../auth/useAuth'
import Button from './Button'
import styles from './Layout.module.css'

/** Structure commune à toutes les pages : en-tête, contenu, pied de page. */
export default function Layout() {
  const { status, logout } = useAuth()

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
              <Button variant="dark" onClick={logout}>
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
