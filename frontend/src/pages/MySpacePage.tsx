import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { listMyFiles, type FileStatusFilter, type FileSummary } from '../api/files'
import { useAuth } from '../auth/useAuth'
import Callout from '../components/Callout'
import FileRow from '../components/FileRow'
import styles from './MySpacePage.module.css'

const FILTERS: ReadonlyArray<{ value: FileStatusFilter; label: string }> = [
  { value: 'all', label: 'Tous' },
  { value: 'active', label: 'Actifs' },
  { value: 'expired', label: 'Expiré' },
]

const EMPTY_MESSAGES: Record<FileStatusFilter, string> = {
  all: 'Tu n’as encore partagé aucun fichier.',
  active: 'Aucun fichier actif pour le moment.',
  expired: 'Aucun fichier expiré.',
}

type ListState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; files: FileSummary[] }

/**
 * US05 — historique « Mes fichiers » (maquette « Mon espace »).
 * Par défaut, seuls les fichiers actifs sont affichés (règle de gestion US06).
 */
export default function MySpacePage() {
  const { token } = useAuth()
  const [filter, setFilter] = useState<FileStatusFilter>('active')
  const [list, setList] = useState<ListState>({ status: 'loading' })

  useEffect(() => {
    if (!token) return
    let cancelled = false
    setList({ status: 'loading' })
    listMyFiles(filter, token)
      .then((files) => !cancelled && setList({ status: 'ready', files }))
      .catch((error: unknown) => {
        if (cancelled) return
        setList({
          status: 'error',
          message:
            error instanceof ApiError ? error.message : 'Impossible de charger tes fichiers.',
        })
      })
    return () => {
      cancelled = true
    }
  }, [filter, token])

  return (
    <section className={styles.section} aria-labelledby="my-files-title">
      <h1 id="my-files-title" className={styles.title}>
        Mes fichiers
      </h1>

      <div className={styles.filters} role="group" aria-label="Filtrer les fichiers">
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={styles.filter}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {list.status === 'loading' && <p role="status">Chargement…</p>}
      {list.status === 'error' && <Callout tone="danger">{list.message}</Callout>}
      {list.status === 'ready' &&
        (list.files.length === 0 ? (
          <p className={styles.empty}>
            {EMPTY_MESSAGES[filter]} <Link to="/">Partager un fichier</Link>
          </p>
        ) : (
          <ul className={styles.list}>
            {list.files.map((file) => (
              <FileRow key={file.id} file={file} />
            ))}
          </ul>
        ))}
    </section>
  )
}
