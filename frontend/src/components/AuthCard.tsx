import type { ReactNode } from 'react'
import styles from './AuthCard.module.css'

interface AuthCardProps {
  title: string
  children: ReactNode
  /** Classe supplémentaire pour adapter la carte (largeur, marges). */
  className?: string
}

/** Carte blanche centrée des maquettes (connexion, inscription, envoi…). */
export default function AuthCard({ title, children, className }: AuthCardProps) {
  return (
    <section
      className={className ? `${styles.card} ${className}` : styles.card}
      aria-labelledby="auth-card-title"
    >
      <h1 id="auth-card-title" className={styles.title}>
        {title}
      </h1>
      {children}
    </section>
  )
}
