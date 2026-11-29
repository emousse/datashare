// Validation côté client : mêmes règles que le back-end (US03 / US04),
// pour un retour immédiat. Le serveur revalide toujours.

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 72

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>

export interface RegisterForm {
  email: string
  password: string
  passwordConfirmation: string
}

export interface LoginForm {
  email: string
  password: string
}

function validateEmail(email: string): string | undefined {
  if (!email.trim()) return 'L’email est requis.'
  if (!EMAIL_PATTERN.test(email.trim())) return 'L’email n’est pas valide.'
  return undefined
}

export function validateRegister(form: RegisterForm): FieldErrors<keyof RegisterForm> {
  const errors: FieldErrors<keyof RegisterForm> = {}

  const email = validateEmail(form.email)
  if (email) errors.email = email

  if (form.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`
  } else if (form.password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `Le mot de passe ne doit pas dépasser ${PASSWORD_MAX_LENGTH} caractères.`
  }

  if (form.passwordConfirmation !== form.password) {
    errors.passwordConfirmation = 'Les mots de passe ne correspondent pas.'
  }
  return errors
}

export function validateLogin(form: LoginForm): FieldErrors<keyof LoginForm> {
  const errors: FieldErrors<keyof LoginForm> = {}
  const email = validateEmail(form.email)
  if (email) errors.email = email
  if (!form.password) errors.password = 'Le mot de passe est requis.'
  return errors
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0
}
