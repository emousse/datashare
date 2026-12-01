/** Erreur renvoyée par l'API, avec un message lisible par l'utilisateur. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  token?: string | null
}

export const NETWORK_ERROR = 'Impossible de joindre le serveur. Réessaie dans un instant.'

/**
 * Émis quand l'API refuse un JWT (401) : session expirée (durée de vie 1 h)
 * ou invalide. AuthProvider l'écoute pour déconnecter proprement.
 */
export const SESSION_EXPIRED_EVENT = 'datashare:session-expired'

/** Signale une session refusée par l'API (seulement si un JWT avait été envoyé). */
export function notifyIfSessionExpired(status: number, token?: string | null): void {
  if (status === 401 && token) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}

/**
 * Appelle l'API DataShare (`/api/...`) et renvoie le corps JSON.
 * Ajoute le JWT dans l'en-tête Authorization s'il est fourni.
 * Un corps FormData (envoi de fichier) part tel quel en multipart.
 * @throws ApiError si le serveur répond une erreur ou est injoignable.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options)
  return (response.status === 204 ? undefined : await response.json()) as T
}

/** Comme apiFetch, mais renvoie le contenu binaire (téléchargement de fichier). */
export async function apiFetchBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  return (await send(path, options)).blob()
}

async function send(
  path: string,
  { method = 'GET', body, token }: RequestOptions,
): Promise<Response> {
  const isForm = body instanceof FormData
  const headers: Record<string, string> = {}
  // Pour un FormData, le navigateur écrit lui-même le Content-Type
  // multipart avec sa « frontière » (boundary) : ne surtout pas le fixer.
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, NETWORK_ERROR)
  }

  if (!response.ok) {
    notifyIfSessionExpired(response.status, token)
    throw new ApiError(response.status, await readErrorMessage(response))
  }
  return response
}

const GENERIC_ERROR = 'Une erreur est survenue. Réessaie dans un instant.'

/** Les erreurs NestJS ont un `message` texte, ou une liste pour la validation. */
export function errorMessageFrom(body: string): string {
  try {
    const { message } = JSON.parse(body) as { message?: string | string[] }
    if (Array.isArray(message)) return message.join(' ')
    if (message) return message
  } catch {
    /* corps vide ou non JSON */
  }
  return GENERIC_ERROR
}

async function readErrorMessage(response: Response): Promise<string> {
  return errorMessageFrom(await response.text())
}
