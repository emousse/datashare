import type { ReactNode } from 'react'
import fileIcon from '../assets/file-image-line.svg'
import { formatFileSize } from '../files/fileRules'
import styles from './FileSummary.module.css'

interface FileSummaryProps {
  name: string
  sizeBytes: number
  /** Action à droite (ex. bouton « Changer »). */
  action?: ReactNode
}

/** Ligne « fichier » de la maquette : icône, nom (tronqué), taille. */
export default function FileSummary({ name, sizeBytes, action }: FileSummaryProps) {
  return (
    <div className={styles.row}>
      <div className={styles.file}>
        <img src={fileIcon} alt="" width={24} height={24} />
        <div className={styles.text}>
          <p className={styles.name} title={name}>
            {name}
          </p>
          <p className={styles.size}>{formatFileSize(sizeBytes)}</p>
        </div>
      </div>
      {action}
    </div>
  )
}
