import { describe, expect, it } from 'vitest'
import { hasErrors, validateLogin, validateRegister } from './validation'

const validRegister = {
  email: 'lisa@datashare.fr',
  password: 'motdepasse123',
  passwordConfirmation: 'motdepasse123',
}

describe('validateRegister (US03)', () => {
  it('accepte un formulaire valide', () => {
    expect(validateRegister(validRegister)).toEqual({})
  })

  it.each(['', '   ', 'lisa', 'lisa@', 'lisa@datashare', 'li sa@datashare.fr'])(
    'refuse l’email « %s »',
    (email) => {
      expect(validateRegister({ ...validRegister, email }).email).toBeDefined()
    },
  )

  it('exige au moins 8 caractères pour le mot de passe', () => {
    const errors = validateRegister({
      ...validRegister,
      password: '1234567',
      passwordConfirmation: '1234567',
    })
    expect(errors.password).toBe('Le mot de passe doit contenir au moins 8 caractères.')
  })

  it('refuse un mot de passe de plus de 72 caractères', () => {
    const long = 'a'.repeat(73)
    const errors = validateRegister({ ...validRegister, password: long, passwordConfirmation: long })
    expect(errors.password).toBeDefined()
  })

  it('exige que la confirmation soit identique', () => {
    const errors = validateRegister({ ...validRegister, passwordConfirmation: 'autre-chose' })
    expect(errors.passwordConfirmation).toBe('Les mots de passe ne correspondent pas.')
  })
})

describe('validateLogin (US04)', () => {
  it('accepte un formulaire valide', () => {
    expect(hasErrors(validateLogin({ email: 'lisa@datashare.fr', password: 'x' }))).toBe(false)
  })

  it('exige un email valide et un mot de passe', () => {
    expect(validateLogin({ email: 'pas-un-email', password: '' })).toEqual({
      email: 'L’email n’est pas valide.',
      password: 'Le mot de passe est requis.',
    })
  })
})
