import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { register } from '../api/auth'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import {
  hasErrors,
  validateRegister,
  type FieldErrors,
  type RegisterForm,
} from '../auth/validation'
import AuthCard from '../components/AuthCard'
import Button from '../components/Button'
import TextField from '../components/TextField'
import styles from './AuthForm.module.css'

/** US03 — Création de compte (maquette « Desktop - 7 »). */
export default function RegisterPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState<RegisterForm>({
    email: '',
    password: '',
    passwordConfirmation: '',
  })
  const [errors, setErrors] = useState<FieldErrors<keyof RegisterForm>>({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated' && !submitting) {
    return <Navigate to="/mon-espace" replace />
  }

  const update = (field: keyof RegisterForm) => (value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setServerError('')
    const validation = validateRegister(form)
    setErrors(validation)
    if (hasErrors(validation)) return

    setSubmitting(true)
    const credentials = { email: form.email.trim(), password: form.password }
    try {
      await register(credentials)
      // Compte créé : on connecte directement l'utilisateur.
      await login(credentials)
      navigate('/mon-espace', { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ email: error.message })
      } else {
        setServerError(error instanceof ApiError ? error.message : 'Une erreur est survenue.')
      }
      setSubmitting(false)
    }
  }

  return (
    <AuthCard title="Créer un compte">
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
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
            autoComplete="new-password"
            placeholder="Saisissez votre mot de passe..."
            value={form.password}
            onChange={(e) => update('password')(e.target.value)}
            error={errors.password}
            required
          />
          <TextField
            label="Vérification du mot de passe"
            type="password"
            name="passwordConfirmation"
            autoComplete="new-password"
            placeholder="Saisissez-le à nouveau"
            value={form.passwordConfirmation}
            onChange={(e) => update('passwordConfirmation')(e.target.value)}
            error={errors.passwordConfirmation}
            required
          />
        </div>
        <div className={styles.actions}>
          <Button to="/login" variant="link" fullWidth>
            J’ai déjà un compte
          </Button>
          <Button type="submit" fullWidth disabled={submitting}>
            {submitting ? 'Création…' : 'Créer mon compte'}
          </Button>
        </div>
      </form>
    </AuthCard>
  )
}
