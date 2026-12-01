import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import * as authApi from '../api/auth'
import { ApiError } from '../api/client'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'

const user = { id: 'u1', email: 'lisa@datashare.fr', createdAt: '2026-11-29T10:00:00Z' }

function Probe() {
  const { status, user, login, logout } = useAuth()
  return (
    <>
      <p>
        {status} {user?.email}
      </p>
      <button onClick={() => void login({ email: 'lisa@datashare.fr', password: 'motdepasse123' })}>
        login
      </button>
      <button onClick={logout}>logout</button>
    </>
  )
}

const renderProvider = () =>
  render(
    <MemoryRouter>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </MemoryRouter>,
  )

describe('AuthProvider', () => {
  it('démarre déconnecté sans JWT enregistré', () => {
    renderProvider()
    expect(screen.getByText('anonymous')).toBeInTheDocument()
  })

  it('enregistre le JWT à la connexion et l’efface à la déconnexion', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({ accessToken: 'jwt', expiresIn: 3600, user })
    renderProvider()

    await userEvent.click(screen.getByRole('button', { name: 'login' }))
    expect(await screen.findByText('authenticated lisa@datashare.fr')).toBeInTheDocument()
    expect(localStorage.getItem('datashare.token')).toBe('jwt')

    await userEvent.click(screen.getByRole('button', { name: 'logout' }))
    expect(screen.getByText('anonymous')).toBeInTheDocument()
    expect(localStorage.getItem('datashare.token')).toBeNull()
  })

  it('restaure la session au rechargement si le JWT est encore valide', async () => {
    localStorage.setItem('datashare.token', 'jwt')
    const me = vi.spyOn(authApi, 'fetchCurrentUser').mockResolvedValue(user)

    renderProvider()

    expect(screen.getByText('checking')).toBeInTheDocument()
    expect(await screen.findByText('authenticated lisa@datashare.fr')).toBeInTheDocument()
    expect(me).toHaveBeenCalledWith('jwt')
  })

  it('oublie un JWT expiré', async () => {
    localStorage.setItem('datashare.token', 'expire')
    vi.spyOn(authApi, 'fetchCurrentUser').mockRejectedValue(new ApiError(401, 'Session expirée'))

    renderProvider()

    await waitFor(() => expect(screen.getByText('anonymous')).toBeInTheDocument())
    expect(localStorage.getItem('datashare.token')).toBeNull()
  })
})
