import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { uploadFile, type UploadResponse } from '../api/files'
import { useAuth } from '../auth/useAuth'
import AuthCard from '../components/AuthCard'
import Button from '../components/Button'
import FileSummary from '../components/FileSummary'
import { CopyIcon, UploadCloudIcon } from '../components/icons'
import SelectField from '../components/SelectField'
import TextField from '../components/TextField'
import {
  DEFAULT_EXPIRATION_DAYS,
  durationLabel,
  EXPIRATION_OPTIONS,
  FILE_PASSWORD_MIN_LENGTH,
  validateFile,
} from '../files/fileRules'
import styles from './HomePage.module.css'

interface Uploaded {
  file: File
  days: number
  result: UploadResponse
}

/**
 * Accueil et envoi de fichier (US01, maquettes « Téléversement ») :
 * accueil → formulaire « Ajouter un fichier » → lien de téléchargement.
 */
export default function HomePage() {
  const { status, token } = useAuth()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [days, setDays] = useState(DEFAULT_EXPIRATION_DAYS)
  const [passwordError, setPasswordError] = useState<string>()
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  /** Part du fichier déjà envoyée (0 à 1) : retour visuel pour les gros fichiers. */
  const [progress, setProgress] = useState(0)
  const [uploaded, setUploaded] = useState<Uploaded | null>(null)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const linkRef = useRef<HTMLAnchorElement>(null)

  const fileError = file ? validateFile(file) : undefined

  /** US01 est réservée aux comptes : un visiteur passe d'abord par la connexion. */
  const chooseFile = () => {
    if (status !== 'authenticated') {
      navigate('/login', { state: { from: '/' } })
      return
    }
    inputRef.current?.click()
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0]
    event.target.value = '' // permet de rechoisir le même fichier
    if (!chosen) return
    setFile(chosen)
    setServerError('')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!file || fileError || !token) return
    if (password && password.length < FILE_PASSWORD_MIN_LENGTH) {
      setPasswordError(
        `Le mot de passe doit contenir au moins ${FILE_PASSWORD_MIN_LENGTH} caractères.`,
      )
      return
    }

    setSubmitting(true)
    setProgress(0)
    setServerError('')
    try {
      const result = await uploadFile(
        { file, expiresInDays: days, password },
        token,
        setProgress,
      )
      setUploaded({ file, days, result })
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Une erreur est survenue.')
    } finally {
      setSubmitting(false)
    }
  }

  /**
   * Copie le lien. Le navigateur peut refuser l'accès au presse-papiers
   * (page non HTTPS, permission refusée) : on sélectionne alors le lien
   * pour qu'un simple Ctrl+C / ⌘+C suffise.
   */
  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
      if (linkRef.current) {
        window.getSelection()?.selectAllChildren(linkRef.current)
      }
    }
  }

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      className="visually-hidden"
      tabIndex={-1}
      aria-label="Fichier à partager"
      onChange={handleFileChange}
    />
  )

  // 3. Réussite : lien à partager (maquette « Desktop - 3 »).
  if (uploaded) {
    const link = uploaded.result.downloadUrl
    return (
      <AuthCard title="Ajouter un fichier" className={styles.card}>
        <FileSummary name={uploaded.file.name} sizeBytes={uploaded.file.size} />
        <div className={styles.success}>
          <p className={styles.message}>
            Félicitations, ton fichier sera conservé chez nous pendant{' '}
            {durationLabel(uploaded.days)} !
          </p>
          <a ref={linkRef} href={link} className={styles.link}>
            {link}
          </a>
        </div>
        <Button onClick={() => void copyLink(link)}>
          <CopyIcon /> Copier le lien
        </Button>
        {/* Annoncé aux lecteurs d'écran (role="status") et affiché. */}
        <p role="status" className={styles.copied}>
          {copyStatus === 'copied' && 'Lien copié !'}
          {copyStatus === 'failed' &&
            'Copie automatique impossible : le lien est sélectionné, fais Ctrl+C (⌘+C sur Mac).'}
        </p>
      </AuthCard>
    )
  }

  // 2. Formulaire « Ajouter un fichier » (maquette « Desktop - 1 »).
  if (file) {
    return (
      <AuthCard title="Ajouter un fichier" className={styles.card}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {fileInput}
          <FileSummary
            name={file.name}
            sizeBytes={file.size}
            action={
              <Button variant="outline" onClick={() => inputRef.current?.click()}>
                Changer
              </Button>
            }
          />
          {fileError && (
            <p role="alert" className={styles.error}>
              {fileError}
            </p>
          )}
          <div className={styles.fields}>
            <TextField
              label="Mot de passe"
              type="password"
              name="password"
              autoComplete="new-password"
              placeholder="Optionnel"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setPasswordError(undefined)
              }}
              error={passwordError}
            />
            <SelectField
              label="Expiration"
              name="expiresInDays"
              options={EXPIRATION_OPTIONS}
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            />
          </div>
          {serverError && (
            <p role="alert" className={styles.error}>
              {serverError}
            </p>
          )}
          {submitting && (
            <progress
              className={styles.progress}
              max={100}
              value={Math.round(progress * 100)}
              aria-label="Progression de l’envoi"
            />
          )}
          <Button type="submit" disabled={Boolean(fileError) || submitting}>
            <UploadCloudIcon />{' '}
            {submitting ? `Téléversement… ${Math.round(progress * 100)} %` : 'Téléverser'}
          </Button>
        </form>
      </AuthCard>
    )
  }

  // 1. Accueil (maquette « Desktop - 2 »).
  return (
    <div className={styles.home}>
      <h1 className={styles.title}>Tu veux partager un fichier ?</h1>
      {fileInput}
      <div className={styles.halo}>
        <button type="button" className={styles.uploadButton} onClick={chooseFile}>
          <UploadCloudIcon size={48} />
          <span className="visually-hidden">Choisir un fichier à partager</span>
        </button>
      </div>
    </div>
  )
}
