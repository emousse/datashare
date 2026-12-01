import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, SESSION_EXPIRED_EVENT } from './client'
import { uploadFile } from './files'

/** Faux XMLHttpRequest : on décide de la réponse et de la progression. */
class FakeXhr {
  static last: FakeXhr
  status = 0
  responseText = ''
  headers: Record<string, string> = {}
  upload: { onprogress?: (event: ProgressEvent) => void } = {}
  onload?: () => void
  onerror?: () => void
  method = ''
  url = ''
  body?: FormData

  constructor() {
    FakeXhr.last = this
  }
  open(method: string, url: string) {
    this.method = method
    this.url = url
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value
  }
  send(body: FormData) {
    this.body = body
  }
  respond(status: number, body: unknown) {
    this.status = status
    this.responseText = JSON.stringify(body)
    this.onload?.()
  }
}

const request = {
  file: new File(['contenu'], 'rapport.pdf'),
  expiresInDays: 3,
  password: 'secret',
}

describe('uploadFile', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('envoie le formulaire multipart avec le JWT et suit la progression', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    const onProgress = vi.fn()

    const promise = uploadFile(request, 'jwt', onProgress)
    const xhr = FakeXhr.last
    expect(xhr.method).toBe('POST')
    expect(xhr.url).toBe('/api/files')
    expect(xhr.headers.Authorization).toBe('Bearer jwt')
    expect(xhr.body?.get('expiresInDays')).toBe('3')
    expect(xhr.body?.get('password')).toBe('secret')

    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 } as ProgressEvent)
    expect(onProgress).toHaveBeenCalledWith(0.25)

    xhr.respond(201, { id: 'f1', token: 't', downloadUrl: 'u', expiresAt: 'e' })
    await expect(promise).resolves.toMatchObject({ id: 'f1' })
  })

  it('transforme une erreur de l’API en ApiError', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    const promise = uploadFile(request, 'jwt')

    FakeXhr.last.respond(415, { message: "Ce type de fichier n'est pas autorisé." })

    await expect(promise).rejects.toEqual(new ApiError(415, "Ce type de fichier n'est pas autorisé."))
  })

  it('signale une session expirée (401)', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)
    const promise = uploadFile(request, 'jwt')

    FakeXhr.last.respond(401, { message: 'Session invalide ou expirée.' })

    await expect(promise).rejects.toMatchObject({ status: 401 })
    expect(listener).toHaveBeenCalledTimes(1)
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })

  it('signale un serveur injoignable', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    const promise = uploadFile(request, 'jwt')

    FakeXhr.last.onerror?.()

    await expect(promise).rejects.toMatchObject({ status: 0 })
  })
})
