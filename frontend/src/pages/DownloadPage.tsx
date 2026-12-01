import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { ApiError } from '../api/client'
import {
  fetchFileContent,
  getDownloadInfo,
  saveBlob,
  type DownloadInfo,
} from '../api/download'
import AuthCard from '../components/AuthCard'
import Button from '../components/Button'
import Callout from '../components/Callout'
import FileSummary from '../components/FileSummary'
import { DownloadCloudIcon } from '../components/icons'
import TextField from '../components/TextField'
import { expirationNotice } from '../files/expiration'
import styles from './DownloadPage.module.css'

type PageState =
  | { status: 'loading' }
  | { status: 'unavailable'; message: string }
  | { status: 'ready'; info: DownloadInfo }

const GENERIC_ERROR = 'Ce lien ne fonctionne pas. Vérifie-le ou réessaie plus tard.'

/** US02 — page publique du lien de téléchargement (maquettes « Téléchargement »). */
export default function DownloadPage() {
  const { token = '' } = useParams()
  const [page, setPage] = useState<PageState>({ status: 'loading' })
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string>()
  const [downloadError, setDownloadError] = useState('')
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    let cancelled = false
    getDownloadInfo(token)
      .then((info) => !cancelled && setPage({ status: 'ready', info }))
      .catch((error: unknown) => {
        if (cancelled) return
        // 404 (lien inconnu) et 410 (expiré) : message de l'API, sinon message générique.
        const message =
          error instanceof ApiError && [404, 410].includes(error.status)
            ? error.message
            : GENERIC_ERROR
        setPage({ status: 'unavailable', message })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  if (page.status === 'loading') {
    return (
      <AuthCard title="Télécharger un fichier">
        <p role="status">Chargement…</p>
      </AuthCard>
    )
  }

  if (page.status === 'unavailable') {
    return (
      <AuthCard title="Télécharger un fichier">
        <Callout tone="danger">{page.message}</Callout>
      </AuthCard>
    )
  }

  const { info } = page
  const notice = expirationNotice(new Date(info.expiresAt))

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setDownloadError('')
    if (info.passwordProtected && !password) {
      setPasswordError('Saisis le mot de passe communiqué avec le lien.')
      return
    }

    setDownloading(true)
    try {
      const blob = await fetchFileContent(token, password || undefined)
      saveBlob(blob, info.originalName)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setPasswordError(error.message)
      } else if (error instanceof ApiError && [404, 410].includes(error.status)) {
        setPage({ status: 'unavailable', message: error.message })
      } else {
        setDownloadError(error instanceof ApiError ? error.message : GENERIC_ERROR)
      }
    } finally {
      setDownloading(false)
    }
  }

  return (
    <AuthCard title="Télécharger un fichier">
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.details}>
          <FileSummary name={info.originalName} sizeBytes={info.sizeBytes} />
          <Callout tone={notice.tone}>{notice.message}</Callout>
          {info.passwordProtected && (
            <TextField
              label="Mot de passe"
              type="password"
              name="password"
              autoComplete="off"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setPasswordError(undefined)
              }}
              error={passwordError}
            />
          )}
        </div>
        {downloadError && <Callout tone="danger">{downloadError}</Callout>}
        <Button
          type="submit"
          fullWidth
          disabled={downloading || (info.passwordProtected && !password)}
        >
          <DownloadCloudIcon /> {downloading ? 'Téléchargement…' : 'Télécharger'}
        </Button>
      </form>
    </AuthCard>
  )
}
