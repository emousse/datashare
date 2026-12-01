import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import * as authApi from '../api/auth'
import { ApiError } from '../api/client'
import * as filesApi from '../api/files'
import { renderApp } from '../test/renderApp'

const user = { id: 'u1', email: 'lisa@datashare.fr', createdAt: '2026-12-01T10:00:00Z' }
const pdf = () => new File(['Bonjour DataShare'], 'rapport-été.pdf', { type: 'application/pdf' })

/** Rend l'accueil avec un utilisateur déjà connecté (JWT valide). */
async function renderLoggedIn() {
  localStorage.setItem('datashare.token', 'jwt')
  vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValue(user)
  const session = userEvent.setup()
  renderApp('/')
  await screen.findByRole('button', { name: 'Déconnexion' })
  return session
}

describe('Accueil et envoi de fichier (US01)', () => {
  it('envoie un visiteur non connecté vers la connexion', async () => {
    renderApp('/')

    await userEvent.click(screen.getByRole('button', { name: 'Choisir un fichier à partager' }))

    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })

  it('affiche le formulaire avec le fichier choisi et une semaine par défaut', async () => {
    const session = await renderLoggedIn()

    await session.upload(screen.getByLabelText('Fichier à partager'), pdf())

    expect(screen.getByRole('heading', { name: 'Ajouter un fichier' })).toBeInTheDocument()
    expect(screen.getByText('rapport-été.pdf')).toBeInTheDocument()
    expect(screen.getByLabelText('Expiration')).toHaveDisplayValue('Une semaine')
    expect(screen.getByRole('button', { name: 'Téléverser' })).toBeEnabled()
  })

  it('bloque un type de fichier interdit avant tout envoi', async () => {
    const upload = vi.spyOn(filesApi, 'uploadFile')
    const session = await renderLoggedIn()

    await session.upload(
      screen.getByLabelText('Fichier à partager'),
      new File(['MZ'], 'installeur.exe'),
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Ce type de fichier n’est pas autorisé.')
    expect(screen.getByRole('button', { name: 'Téléverser' })).toBeDisabled()
    expect(upload).not.toHaveBeenCalled()
  })

  it('envoie le fichier avec la durée et le mot de passe choisis, puis affiche le lien', async () => {
    const link = 'http://localhost:5173/download/abc'
    const upload = vi.spyOn(filesApi, 'uploadFile').mockResolvedValue({
      id: 'f1',
      token: 'abc',
      downloadUrl: link,
      expiresAt: '2026-12-04T10:00:00Z',
    })
    const session = await renderLoggedIn()
    const file = pdf()

    await session.upload(screen.getByLabelText('Fichier à partager'), file)
    await session.type(screen.getByLabelText('Mot de passe'), 'secret')
    await session.selectOptions(screen.getByLabelText('Expiration'), '3')
    await session.click(screen.getByRole('button', { name: 'Téléverser' }))

    expect(upload).toHaveBeenCalledWith(
      { file, expiresInDays: 3, password: 'secret' },
      'jwt',
      expect.any(Function),
    )
    expect(
      await screen.findByText('Félicitations, ton fichier sera conservé chez nous pendant 3 jours !'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', link)

    await session.click(screen.getByRole('button', { name: 'Copier le lien' }))
    await expect(navigator.clipboard.readText()).resolves.toBe(link)
    expect(screen.getByRole('status')).toHaveTextContent('Lien copié !')
  })

  it('sélectionne le lien si le navigateur refuse la copie', async () => {
    const link = 'http://localhost:5173/download/abc'
    vi.spyOn(filesApi, 'uploadFile').mockResolvedValue({
      id: 'f1',
      token: 'abc',
      downloadUrl: link,
      expiresAt: '2026-12-08T10:00:00Z',
    })
    const session = await renderLoggedIn()
    await session.upload(screen.getByLabelText('Fichier à partager'), pdf())
    await session.click(screen.getByRole('button', { name: 'Téléverser' }))
    await screen.findByRole('link', { name: link })
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new DOMException('Write permission denied.', 'NotAllowedError'),
    )

    await session.click(screen.getByRole('button', { name: 'Copier le lien' }))

    expect(screen.getByRole('status')).toHaveTextContent('Copie automatique impossible')
    expect(window.getSelection()?.toString()).toBe(link)
  })

  it('refuse un mot de passe trop court sans appeler l’API', async () => {
    const upload = vi.spyOn(filesApi, 'uploadFile')
    const session = await renderLoggedIn()

    await session.upload(screen.getByLabelText('Fichier à partager'), pdf())
    await session.type(screen.getByLabelText('Mot de passe'), '12345')
    await session.click(screen.getByRole('button', { name: 'Téléverser' }))

    expect(screen.getByLabelText('Mot de passe')).toHaveAccessibleDescription(
      'Le mot de passe doit contenir au moins 6 caractères.',
    )
    expect(upload).not.toHaveBeenCalled()
  })

  it('affiche la progression pendant l’envoi', async () => {
    vi.spyOn(filesApi, 'uploadFile').mockImplementation((_request, _token, onProgress) => {
      onProgress?.(0.42)
      return new Promise(() => undefined) // envoi toujours en cours
    })
    const session = await renderLoggedIn()

    await session.upload(screen.getByLabelText('Fichier à partager'), pdf())
    await session.click(screen.getByRole('button', { name: 'Téléverser' }))

    expect(await screen.findByRole('progressbar', { name: 'Progression de l’envoi' })).toHaveValue(42)
    expect(screen.getByRole('button', { name: /Téléversement… 42 %/ })).toBeDisabled()
  })

  it('affiche l’erreur renvoyée par l’API', async () => {
    vi.spyOn(filesApi, 'uploadFile').mockRejectedValue(
      new ApiError(413, 'Le fichier dépasse la taille maximale de 1 Go.'),
    )
    const session = await renderLoggedIn()

    await session.upload(screen.getByLabelText('Fichier à partager'), pdf())
    await session.click(screen.getByRole('button', { name: 'Téléverser' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Le fichier dépasse la taille maximale de 1 Go.',
    )
  })
})
