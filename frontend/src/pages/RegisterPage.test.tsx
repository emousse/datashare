import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '../api/auth'
import { ApiError } from '../api/client'
import * as filesApi from '../api/files'
import { renderApp } from '../test/renderApp'

const user = { id: 'u1', email: 'lisa@datashare.fr', createdAt: '2026-11-29T10:00:00Z' }

async function fillForm(email: string, password: string, confirmation = password) {
  await userEvent.type(screen.getByLabelText('Email'), email)
  await userEvent.type(screen.getByLabelText('Mot de passe'), password)
  await userEvent.type(screen.getByLabelText('Vérification du mot de passe'), confirmation)
  await userEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }))
}

describe('Page de création de compte (US03)', () => {
  // Après connexion, « Mes fichiers » charge l'historique : on le simule vide.
  beforeEach(() => {
    vi.spyOn(filesApi, 'listMyFiles').mockResolvedValue([])
  })

  it('refuse des mots de passe différents sans appeler l’API', async () => {
    const register = vi.spyOn(authApi, 'register')
    renderApp('/register')

    await fillForm('lisa@datashare.fr', 'motdepasse123', 'autre-chose')

    expect(screen.getByLabelText('Vérification du mot de passe')).toHaveAccessibleDescription(
      'Les mots de passe ne correspondent pas.',
    )
    expect(register).not.toHaveBeenCalled()
  })

  it('crée le compte, connecte l’utilisateur et ouvre son espace', async () => {
    const register = vi.spyOn(authApi, 'register').mockResolvedValue(user)
    vi.spyOn(authApi, 'login').mockResolvedValue({ accessToken: 'jwt', expiresIn: 3600, user })
    renderApp('/register')

    await fillForm('lisa@datashare.fr', 'motdepasse123')

    expect(await screen.findByRole('heading', { name: 'Mes fichiers' })).toBeInTheDocument()
    expect(register).toHaveBeenCalledWith({
      email: 'lisa@datashare.fr',
      password: 'motdepasse123',
    })
  })

  it('signale un email déjà utilisé sur le champ email', async () => {
    vi.spyOn(authApi, 'register').mockRejectedValue(
      new ApiError(409, 'Cet email est déjà utilisé.'),
    )
    renderApp('/register')

    await fillForm('lisa@datashare.fr', 'motdepasse123')

    expect(await screen.findByText('Cet email est déjà utilisé.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })
})
