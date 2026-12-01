import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { hasErrors, validateLogin, type FieldErrors, type LoginForm } from '../auth/validation'
import AuthCard from '../components/AuthCard'
import Callout from '../components/Callout'
import Button from '../components/Button'
import TextField from '../components/TextField'
import styles from './AuthForm.module.css'

/** US04 — Connexion (maquette « Desktop - 6 »). */
export default function LoginPage() {
  const { status, login, sessionExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/mon-espace'

  const [form, setForm] = useState<LoginForm>({ email: '', password: '' })
  const [errors, setErrors] = useState<FieldErrors<keyof LoginForm>>({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated' && !submitting) {
    return <Navigate to={redirectTo} replace />
  }

  const update = (field: keyof LoginForm) => (value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setServerError('')
    const validation = validateLogin(form)
    setErrors(validation)
    if (hasErrors(validation)) return

    setSubmitting(true)
    try {
      await login(form)
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Une erreur est survenue.')
      setSubmitting(false)
    }
  }

  return (
    <AuthCard title="Connexion">
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {sessionExpired && !serverError && (
          <Callout tone="info">Ta session a expiré. Reconnecte-toi pour continuer.</Callout>
        )}
        <p role="alert" className={styles.alert}>
          {serverError}
        </p>
        <div className={styles.fields}>
          <TextField
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="Saisissez votre email..."
            value={form.email}
            onChange={(e) => update('email')(e.target.value)}
            error={errors.email}
            required
          />
          <TextField
            label="Mot de passe"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Saisissez votre mot de passe..."
            value={form.password}
            onChange={(e) => update('password')(e.target.value)}
            error={errors.password}
            required
          />
        </div>
        <div className={styles.actions}>
          <Button to="/register" variant="link" fullWidth>
            Créer un compte
          </Button>
          <Button type="submit" fullWidth disabled={submitting}>
            {submitting ? 'Connexion…' : 'Connexion'}
          </Button>
        </div>
      </form>
    </AuthCard>
  )
}
