import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import Button from './Button'
import { LogOutIcon } from './icons'
import styles from './SpaceLayout.module.css'

/**
 * Mise en page de l'espace personnel (maquette « Mon espace ») :
 * barre latérale (logo, navigation, copyright) et bandeau d'actions.
 */
export default function SpaceLayout() {
  const navigate = useNavigate()
  const { logout } = useAuth()

  return (
    <div className={styles.page}>
      <aside className={styles.sidebar}>
        <Link to="/" className={styles.logo}>
          DataShare
        </Link>
        <nav aria-label="Espace personnel" className={styles.nav}>
          <NavLink to="/mon-espace" className={styles.navLink}>
            Mes fichiers
          </NavLink>
        </nav>
        <p className={styles.copyright}>
          Copyright DataShare<sup>©</sup> 2025
        </p>
      </aside>

      <div className={styles.content}>
        <header className={styles.topbar}>
          <Button variant="dark" className={styles.compact} onClick={() => void navigate('/')}>
            Ajouter des fichiers
          </Button>
          <Button variant="link" className={styles.compact} onClick={logout}>
            <LogOutIcon /> Déconnexion
          </Button>
        </header>
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
