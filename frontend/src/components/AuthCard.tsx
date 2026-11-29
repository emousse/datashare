import type { ReactNode } from 'react'
import styles from './AuthCard.module.css'

/** Carte blanche centrée des écrans Connexion / Créer un compte. */
export default function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.card} aria-labelledby="auth-card-title">
      <h1 id="auth-card-title" className={styles.title}>
        {title}
      </h1>
      {children}
    </section>
  )
}
