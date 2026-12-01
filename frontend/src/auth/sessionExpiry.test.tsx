import { act, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as authApi from '../api/auth'
import { notifyIfSessionExpired, SESSION_EXPIRED_EVENT } from '../api/client'
import * as filesApi from '../api/files'
import { renderApp } from '../test/renderApp'

const user = { id: 'u1', email: 'lisa@datashare.fr', createdAt: '2026-12-01T10:00:00Z' }

describe('notifyIfSessionExpired', () => {
  it('signale un 401 seulement si un JWT avait été envoyé', () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)

    notifyIfSessionExpired(401, null) // connexion ratée : pas une session expirée
    notifyIfSessionExpired(404, 'jwt')
    expect(listener).not.toHaveBeenCalled()

    notifyIfSessionExpired(401, 'jwt')
    expect(listener).toHaveBeenCalledTimes(1)
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })
})

describe('Session expirée en cours d’utilisation', () => {
  it('déconnecte et renvoie vers la connexion avec une explication', async () => {
    localStorage.setItem('datashare.token', 'jwt')
    vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValue(user)
    vi.spyOn(filesApi, 'listMyFiles').mockResolvedValue([])
    renderApp('/mon-espace')
    await screen.findByRole('heading', { name: 'Mes fichiers' })

    // L'API vient de refuser le JWT (expiré au bout d'1 h).
    act(() => {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    })

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
    expect(screen.getByText('Ta session a expiré. Reconnecte-toi pour continuer.')).toBeInTheDocument()
    expect(localStorage.getItem('datashare.token')).toBeNull()
  })

  it('ignore l’événement quand personne n’est connecté', async () => {
    renderApp('/')
    act(() => {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    })
    expect(screen.getByRole('heading', { name: 'Tu veux partager un fichier ?' })).toBeInTheDocument()
  })
})
