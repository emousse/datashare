import type { ReactNode } from 'react'
import styles from './Callout.module.css'
import { AlertOctagonIcon, AlertTriangleIcon, InfoIcon } from './icons'

type Tone = 'info' | 'warning' | 'danger'

const ICONS: Record<Tone, ReactNode> = {
  info: <InfoIcon />,
  warning: <AlertTriangleIcon />,
  danger: <AlertOctagonIcon />,
}

/**
 * Encadré d'information de la maquette (« Callout Component ») :
 * bleu (info), orange (avertissement), rouge (erreur).
 * Une erreur est annoncée immédiatement aux lecteurs d'écran (role="alert").
 */
export default function Callout({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <div className={`${styles.callout} ${styles[tone]}`} role={tone === 'danger' ? 'alert' : 'status'}>
      {ICONS[tone]}
      <p className={styles.text}>{children}</p>
    </div>
  )
}
