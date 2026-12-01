import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import * as downloadApi from '../api/download'
import { renderApp } from '../test/renderApp'

const TOKEN = 'q8Jz3nV0cXf2LkP9wR4tY7uI1oA6sD5gH3jK0lZ8xC2'
const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()

const info = (overrides: Partial<downloadApi.DownloadInfo> = {}): downloadApi.DownloadInfo => ({
  originalName: 'rapport-été.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 2_726_297,
  expiresAt: inDays(3.5),
  passwordProtected: false,
  ...overrides,
})

function renderDownload(details: downloadApi.DownloadInfo | Error) {
  const spy = vi.spyOn(downloadApi, 'getDownloadInfo')
  if (details instanceof Error) spy.mockRejectedValue(details)
  else spy.mockResolvedValue(details)
  const save = vi.spyOn(downloadApi, 'saveBlob').mockImplementation(() => undefined)
  renderApp(`/download/${TOKEN}`)
  return { save }
}

describe('Page de téléchargement (US02)', () => {
  it('affiche le fichier et sa date d’expiration, sans compte', async () => {
    renderDownload(info())

    expect(await screen.findByText('rapport-été.pdf')).toBeInTheDocument()
    expect(screen.getByText('2,6 Mo')).toBeInTheDocument()
    expect(screen.getByText(/Ce fichier expirera dans \d jours\./)).toBeInTheDocument()
    expect(screen.queryByLabelText('Mot de passe')).not.toBeInTheDocument()
    expect(downloadApi.getDownloadInfo).toHaveBeenCalledWith(TOKEN)
  })

  it('télécharge le fichier sous son nom d’origine', async () => {
    const blob = new Blob(['contenu'])
    const fetchContent = vi.spyOn(downloadApi, 'fetchFileContent').mockResolvedValue(blob)
    const { save } = renderDownload(info())

    await userEvent.click(await screen.findByRole('button', { name: 'Télécharger' }))

    expect(fetchContent).toHaveBeenCalledWith(TOKEN, undefined)
    expect(save).toHaveBeenCalledWith(blob, 'rapport-été.pdf')
  })

  it('demande le mot de passe d’un fichier protégé', async () => {
    const fetchContent = vi
      .spyOn(downloadApi, 'fetchFileContent')
      .mockResolvedValue(new Blob(['contenu']))
    renderDownload(info({ passwordProtected: true }))

    const button = await screen.findByRole('button', { name: 'Télécharger' })
    expect(button).toBeDisabled()

    await userEvent.type(screen.getByLabelText('Mot de passe'), 'secret')
    await userEvent.click(button)

    expect(fetchContent).toHaveBeenCalledWith(TOKEN, 'secret')
  })

  it('signale un mauvais mot de passe sur le champ', async () => {
    vi.spyOn(downloadApi, 'fetchFileContent').mockRejectedValue(
      new ApiError(401, 'Mot de passe incorrect.'),
    )
    const { save } = renderDownload(info({ passwordProtected: true }))

    await userEvent.type(await screen.findByLabelText('Mot de passe'), 'faux')
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger' }))

    expect(screen.getByLabelText('Mot de passe')).toHaveAccessibleDescription(
      'Mot de passe incorrect.',
    )
    expect(save).not.toHaveBeenCalled()
  })

  it('avertit quand le lien expire demain', async () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    renderDownload(info({ expiresAt: tomorrow.toISOString() }))

    expect(await screen.findByText('Ce fichier expirera demain.')).toBeInTheDocument()
  })

  it.each([
    [410, "Ce fichier n'est plus disponible en téléchargement car il a expiré."],
    [404, "Ce lien de téléchargement n'existe pas."],
  ])('affiche l’erreur %i de l’API sans bouton', async (status, message) => {
    renderDownload(new ApiError(status, message))

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByRole('button', { name: 'Télécharger' })).not.toBeInTheDocument()
  })

  it('reste accessible aux visiteurs non connectés (pas de redirection)', async () => {
    renderDownload(info())
    expect(await screen.findByRole('heading', { name: 'Télécharger un fichier' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeInTheDocument()
  })
})
