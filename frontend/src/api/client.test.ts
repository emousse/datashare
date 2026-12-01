import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiFetch, apiFetchBlob } from './client'

function mockFetch(response: Response | Error) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(() =>
      response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
    )
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

describe('apiFetch', () => {
  it('préfixe /api, envoie le JSON et le JWT', async () => {
    const fetchSpy = mockFetch(json({ ok: true }))

    await expect(
      apiFetch('/auth/login', { method: 'POST', body: { a: 1 }, token: 'jwt' }),
    ).resolves.toEqual({ ok: true })

    expect(fetchSpy).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer jwt' },
      body: '{"a":1}',
    })
  })

  it('envoie un FormData tel quel, sans imposer de Content-Type (multipart)', async () => {
    const fetchSpy = mockFetch(json({ id: 'f1' }, 201))
    const form = new FormData()
    form.append('expiresInDays', '3')

    await apiFetch('/files', { method: 'POST', body: form, token: 'jwt' })

    expect(fetchSpy).toHaveBeenCalledWith('/api/files', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt' },
      body: form,
    })
  })

  it('renvoie le contenu binaire avec apiFetchBlob', async () => {
    mockFetch(new Response('contenu', { status: 200 }))

    const blob = await apiFetchBlob('/download/abc', { method: 'POST', body: {} })

    // Le Blob de jsdom n'a pas .text() : on vérifie la taille du contenu reçu.
    expect(blob.size).toBe('contenu'.length)
  })

  it('transforme une erreur de l’API en ApiError avec son message', async () => {
    mockFetch(json({ statusCode: 409, message: 'Cet email est déjà utilisé.' }, 409))

    await expect(apiFetch('/auth/register')).rejects.toEqual(
      new ApiError(409, 'Cet email est déjà utilisé.'),
    )
  })

  it('assemble les messages de validation renvoyés sous forme de liste', async () => {
    mockFetch(json({ statusCode: 400, message: ['Email invalide.', 'Trop court.'] }, 400))

    await expect(apiFetch('/auth/register')).rejects.toThrow('Email invalide. Trop court.')
  })

  it('signale un serveur injoignable', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    await expect(apiFetch('/auth/me')).rejects.toMatchObject({ status: 0 })
  })
})
