import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import styles from './Button.module.css'

type Variant = 'primary' | 'outline' | 'dark' | 'link'

type ButtonProps = {
  variant?: Variant
  fullWidth?: boolean
  /** Si fourni, le bouton est un lien de navigation. */
  to?: string
  children: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>

/** Boutons de la maquette : primaire, contour (« Changer »), sombre (en-tête), lien. */
export default function Button({
  variant = 'primary',
  fullWidth = false,
  to,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [styles.button, styles[variant], fullWidth && styles.fullWidth, className]
    .filter(Boolean)
    .join(' ')

  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    )
  }
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  )
}
