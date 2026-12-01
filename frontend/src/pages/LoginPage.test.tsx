import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '../api/auth'
import { ApiError } from '../api/client'
import * as filesApi from '../api/files'
import { renderApp } from '../test/renderApp'

const user = { id: 'u1', email: 'lisa@datashare.fr', createdAt: '2026-11-29T10:00:00Z' }

describe('Page de connexion (US04)', () => {
  // Après connexion, « Mes fichiers » charge l'historique : on le simule vide.
  beforeEach(() => {
    vi.spyOn(filesApi, 'listMyFiles').mockResolvedValue([])
  })

  it('affiche les champs avec leurs libellés (accessibilité)', () => {
    renderApp('/login')

    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('type', 'password')
    expect(screen.getByRole('link', { name: 'Créer un compte' })).toHaveAttribute(
      'href',
      '/register',
    )
  })

  it('valide les champs sans appeler l’API', async () => {
    const login = vi.spyOn(authApi, 'login')
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Email'), 'pas-un-email')
    await userEvent.click(screen.getByRole('button', { name: 'Connexion' }))

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('L’email n’est pas valide.')
    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('aria-invalid', 'true')
    expect(login).not.toHaveBeenCalled()
  })

  it('connecte l’utilisateur puis l’emmène dans son espace', async () => {
    const login = vi
      .spyOn(authApi, 'login')
      .mockResolvedValue({ accessToken: 'jwt', expiresIn: 3600, user })
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Email'), 'lisa@datashare.fr')
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'motdepasse123')
    await userEvent.click(screen.getByRole('button', { name: 'Connexion' }))

    expect(await screen.findByRole('heading', { name: 'Mes fichiers' })).toBeInTheDocument()
    expect(login).toHaveBeenCalledWith({ email: 'lisa@datashare.fr', password: 'motdepasse123' })
    expect(screen.getByRole('button', { name: 'Déconnexion' })).toBeInTheDocument()
  })

  it('affiche le message de l’API en cas d’identifiants incorrects', async () => {
    vi.spyOn(authApi, 'login').mockRejectedValue(
      new ApiError(401, 'Email ou mot de passe incorrect.'),
    )
    renderApp('/login')

    await userEvent.type(screen.getByLabelText('Email'), 'lisa@datashare.fr')
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'mauvais')
    await userEvent.click(screen.getByRole('button', { name: 'Connexion' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou mot de passe incorrect.')
  })

  it('ramène à l’accueil après la déconnexion depuis « Mon espace »', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({ accessToken: 'jwt', expiresIn: 3600, user })
    renderApp('/login')
    await userEvent.type(screen.getByLabelText('Email'), 'lisa@datashare.fr')
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'motdepasse123')
    await userEvent.click(screen.getByRole('button', { name: 'Connexion' }))
    await screen.findByRole('heading', { name: 'Mes fichiers' })

    await userEvent.click(screen.getByRole('button', { name: 'Déconnexion' }))

    expect(screen.getByRole('heading', { name: 'Tu veux partager un fichier ?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeInTheDocument()
  })

  it('renvoie vers la connexion quand on ouvre « Mon espace » sans être connecté', () => {
    renderApp('/mon-espace')
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })
})
