import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import * as authApi from '../api/auth'
import { ApiError } from '../api/client'
import * as downloadApi from '../api/download'
import * as filesApi from '../api/files'
import { renderApp } from '../test/renderApp'

const user = { id: 'u1', email: 'lisa@datashare.fr', createdAt: '2026-12-01T10:00:00Z' }
const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()

const file = (overrides: Partial<filesApi.FileSummary>): filesApi.FileSummary => ({
  id: 'f1',
  originalName: 'IMG_9210.jpg',
  mimeType: 'image/jpeg',
  sizeBytes: 2048,
  uploadedAt: inDays(-1),
  expiresAt: inDays(2.5),
  status: 'active',
  downloadUrl: 'http://localhost:5173/download/tokA',
  passwordProtected: false,
  ...overrides,
})

const files = [
  file({ id: 'a', originalName: 'IMG_9210.jpg', passwordProtected: true }),
  file({ id: 'b', originalName: 'compo2.mp3', mimeType: 'audio/mpeg', expiresAt: inDays(1) }),
  file({
    id: 'c',
    originalName: 'vacances_ardeche.mp4',
    mimeType: 'video/mp4',
    expiresAt: inDays(-1),
    status: 'expired',
  }),
]

/** Ouvre « Mon espace » avec un utilisateur connecté et l'historique donné. */
async function renderMySpace(list: filesApi.FileSummary[] | Error = files) {
  localStorage.setItem('datashare.token', 'jwt')
  vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValue(user)
  const spy = vi.spyOn(filesApi, 'listMyFiles')
  if (list instanceof Error) spy.mockRejectedValue(list)
  else spy.mockResolvedValue(list)
  renderApp('/mon-espace')
  await screen.findByRole('heading', { name: 'Mes fichiers' })
  return spy
}

describe('Mon espace — historique (US05)', () => {
  it('affiche les fichiers actifs par défaut, avec le JWT de l’utilisateur', async () => {
    const list = await renderMySpace()

    // L'appel part dans un useEffect, après l'affichage du titre : on attend
    // d'abord les lignes (preuve que l'appel a eu lieu) avant de le vérifier.
    expect(await screen.findAllByRole('listitem')).toHaveLength(3)
    expect(list).toHaveBeenCalledWith('active', 'jwt')
    expect(screen.getByRole('button', { name: 'Actifs' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('affiche l’état de chaque fichier comme la maquette', async () => {
    await renderMySpace()
    const [photo, music, video] = await screen.findAllByRole('listitem')

    expect(within(photo).getByText(/Expire dans \d jours/)).toBeInTheDocument()
    expect(within(photo).getByText('Protégé par un mot de passe')).toBeInTheDocument()
    expect(within(photo).getByRole('link', { name: 'Accéder à IMG_9210.jpg' })).toHaveAttribute(
      'href',
      '/download/tokA',
    )

    expect(within(music).getByText('Expire demain')).toBeInTheDocument()
    expect(within(music).queryByText('Protégé par un mot de passe')).not.toBeInTheDocument()

    expect(within(video).getByText('Expiré')).toBeInTheDocument()
    expect(within(video).getByText(/Ce fichier a expiré/)).toBeInTheDocument()
    expect(within(video).queryByRole('link')).not.toBeInTheDocument()
  })

  it('recharge la liste quand on change de filtre', async () => {
    const list = await renderMySpace()

    await userEvent.click(screen.getByRole('button', { name: 'Tous' }))
    expect(list).toHaveBeenLastCalledWith('all', 'jwt')
    expect(screen.getByRole('button', { name: 'Tous' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Expiré' }))
    expect(list).toHaveBeenLastCalledWith('expired', 'jwt')
  })

  it('invite à partager un premier fichier quand la liste est vide', async () => {
    await renderMySpace([])

    expect(await screen.findByText(/Aucun fichier actif pour le moment/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Partager un fichier' })).toHaveAttribute('href', '/')
  })

  it('affiche l’erreur de l’API', async () => {
    await renderMySpace(new ApiError(500, 'Le serveur ne répond pas.'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Le serveur ne répond pas.')
  })

  it('ouvre la page de téléchargement avec « Accéder »', async () => {
    vi.spyOn(downloadApi, 'getDownloadInfo').mockResolvedValue({
      originalName: 'IMG_9210.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 2048,
      expiresAt: inDays(2.5),
      passwordProtected: true,
    })
    await renderMySpace()

    await userEvent.click(await screen.findByRole('link', { name: 'Accéder à IMG_9210.jpg' }))

    expect(await screen.findByRole('heading', { name: 'Télécharger un fichier' })).toBeInTheDocument()
    expect(downloadApi.getDownloadInfo).toHaveBeenCalledWith('tokA')
  })

  describe('suppression (US06)', () => {
    it('ne supprime rien si l’utilisateur annule la confirmation', async () => {
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
      const remove = vi.spyOn(filesApi, 'deleteFile')
      await renderMySpace()

      await userEvent.click(await screen.findByRole('button', { name: 'Supprimer IMG_9210.jpg' }))

      expect(confirm).toHaveBeenCalledWith(expect.stringContaining('« IMG_9210.jpg »'))
      expect(remove).not.toHaveBeenCalled()
      expect(screen.getAllByRole('listitem')).toHaveLength(3)
    })

    it('supprime après confirmation et retire la ligne', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const remove = vi.spyOn(filesApi, 'deleteFile').mockResolvedValue(undefined)
      await renderMySpace()

      await userEvent.click(await screen.findByRole('button', { name: 'Supprimer IMG_9210.jpg' }))

      expect(remove).toHaveBeenCalledWith('a', 'jwt')
      expect(await screen.findByText('« IMG_9210.jpg » a été supprimé.')).toBeInTheDocument()
      expect(screen.getAllByRole('listitem')).toHaveLength(2)
      expect(screen.queryByText('IMG_9210.jpg')).not.toBeInTheDocument()
    })

    it('garde la ligne et affiche l’erreur si la suppression échoue', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      vi.spyOn(filesApi, 'deleteFile').mockRejectedValue(new ApiError(404, 'Fichier introuvable.'))
      await renderMySpace()

      await userEvent.click(await screen.findByRole('button', { name: 'Supprimer compo2.mp3' }))

      expect(await screen.findByText('Fichier introuvable.')).toBeInTheDocument()
      expect(screen.getAllByRole('listitem')).toHaveLength(3)
    })

    it('ne propose pas de supprimer un fichier expiré', async () => {
      await renderMySpace()
      const rows = await screen.findAllByRole('listitem')
      expect(within(rows[2]).queryByRole('button', { name: /Supprimer/ })).not.toBeInTheDocument()
    })
  })

  it('déconnecte et ramène à l’accueil', async () => {
    await renderMySpace()

    await userEvent.click(screen.getByRole('button', { name: 'Déconnexion' }))

    expect(screen.getByRole('heading', { name: 'Tu veux partager un fichier ?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeInTheDocument()
    expect(localStorage.getItem('datashare.token')).toBeNull()
  })
})
