import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/client'
import { deleteFile, listMyFiles, type FileStatusFilter, type FileSummary } from '../api/files'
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
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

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

  /** US06 — suppression définitive, après confirmation explicite. */
  const handleDelete = async (file: FileSummary) => {
    if (!token) return
    const confirmed = window.confirm(
      `Supprimer définitivement « ${file.originalName} » ?\n` +
        'Le lien de téléchargement ne fonctionnera plus. Cette action est irréversible.',
    )
    if (!confirmed) return

    setDeletingId(file.id)
    setFeedback(null)
    try {
      await deleteFile(file.id, token)
      setList((current) =>
        current.status === 'ready'
          ? { status: 'ready', files: current.files.filter((f) => f.id !== file.id) }
          : current,
      )
      setFeedback({ tone: 'success', text: `« ${file.originalName} » a été supprimé.` })
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: error instanceof ApiError ? error.message : 'La suppression a échoué.',
      })
    } finally {
      setDeletingId(null)
    }
  }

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

      {/* Résultat de la suppression, annoncé aux lecteurs d'écran. */}
      <p aria-live="polite" className={feedback ? styles[feedback.tone] : undefined}>
        {feedback?.text}
      </p>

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
              <FileRow
                key={file.id}
                file={file}
                onDelete={(target) => void handleDelete(target)}
                deleting={deletingId === file.id}
              />
            ))}
          </ul>
        ))}
    </section>
  )
}
