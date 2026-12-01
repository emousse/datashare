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

const NETWORK_ERROR = 'Impossible de joindre le serveur. Réessaie dans un instant.'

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
    throw new ApiError(response.status, await readErrorMessage(response))
  }
  return response
}

/** Les erreurs NestJS ont un `message` texte, ou une liste pour la validation. */
async function readErrorMessage(response: Response): Promise<string> {
  try {
    const { message } = (await response.json()) as { message?: string | string[] }
    if (Array.isArray(message)) return message.join(' ')
    if (message) return message
  } catch {
    /* corps vide ou non JSON */
  }
  return 'Une erreur est survenue. Réessaie dans un instant.'
}
