import { Link } from 'react-router'
import imageIcon from '../assets/file-image-line.svg'
import musicIcon from '../assets/file-music-line.svg'
import videoIcon from '../assets/file-video-line.svg'
import type { FileSummary } from '../api/files'
import { historyExpirationLabel } from '../files/expiration'
import styles from './FileRow.module.css'
import Button from './Button'
import { ArrowRightIcon, LockIcon, TrashIcon } from './icons'

/** Icône de la maquette selon le type de fichier (image par défaut). */
function iconFor(mimeType: string): string {
  if (mimeType.startsWith('audio/')) return musicIcon
  if (mimeType.startsWith('video/')) return videoIcon
  return imageIcon
}

/** Chemin de la page de téléchargement, pour naviguer sans recharger l'application. */
function downloadPath(downloadUrl: string): string {
  return new URL(downloadUrl, window.location.origin).pathname
}

interface FileRowProps {
  file: FileSummary
  /** US06 — demande de suppression (la confirmation est gérée par la page). */
  onDelete: (file: FileSummary) => void
  deleting?: boolean
}

/** Une ligne de l'historique « Mes fichiers » (US05, suppression US06). */
export default function FileRow({ file, onDelete, deleting = false }: FileRowProps) {
  const expired = file.status === 'expired'

  return (
    <li className={styles.row}>
      <img src={iconFor(file.mimeType)} alt="" width={24} height={24} />
      <div className={styles.text}>
        <p className={styles.name} title={file.originalName}>
          {file.originalName}
        </p>
        <p className={expired ? `${styles.expiry} ${styles.expired}` : styles.expiry}>
          {historyExpirationLabel(new Date(file.expiresAt))}
        </p>
      </div>
      {expired ? (
        <p className={styles.gone}>Ce fichier a expiré, il n’est plus stocké chez nous</p>
      ) : (
        <div className={styles.actions}>
          {file.passwordProtected && (
            <span className={styles.lock} title="Protégé par un mot de passe">
              <LockIcon />
              <span className="visually-hidden">Protégé par un mot de passe</span>
            </span>
          )}
          <Button
            variant="outline"
            onClick={() => onDelete(file)}
            disabled={deleting}
            aria-label={`Supprimer ${file.originalName}`}
          >
            <TrashIcon /> {deleting ? 'Suppression…' : 'Supprimer'}
          </Button>
          <Link
            to={downloadPath(file.downloadUrl)}
            className={styles.access}
            aria-label={`Accéder à ${file.originalName}`}
          >
            Accéder <ArrowRightIcon />
          </Link>
        </div>
      )}
    </li>
  )
}
