import {
  ApiError,
  apiFetch,
  errorMessageFrom,
  NETWORK_ERROR,
  notifyIfSessionExpired,
} from './client'

export interface UploadRequest {
  file: File
  expiresInDays: number
  password?: string
}

export interface UploadResponse {
  id: string
  token: string
  downloadUrl: string
  expiresAt: string
}

export type FileStatusFilter = 'all' | 'active' | 'expired'

export interface FileSummary {
  id: string
  originalName: string
  mimeType: string
  sizeBytes: number
  uploadedAt: string
  expiresAt: string
  status: 'active' | 'expired'
  downloadUrl: string
  passwordProtected: boolean
}

/** US05 — GET /api/files?status=… : historique de l'utilisateur connecté. */
export function listMyFiles(status: FileStatusFilter, token: string): Promise<FileSummary[]> {
  return apiFetch<FileSummary[]>(`/files?status=${status}`, { token })
}

/** US06 — DELETE /api/files/:id : suppression définitive (204). */
export function deleteFile(id: string, token: string): Promise<void> {
  return apiFetch<void>(`/files/${encodeURIComponent(id)}`, { method: 'DELETE', token })
}

/**
 * US01 — POST /api/files (multipart/form-data).
 * XMLHttpRequest plutôt que fetch : lui seul donne la progression de l'envoi,
 * indispensable pour un fichier de plusieurs centaines de Mo.
 * @param onProgress reçoit la part envoyée, de 0 à 1
 */
export function uploadFile(
  { file, expiresInDays, password }: UploadRequest,
  token: string,
  onProgress?: (fraction: number) => void,
): Promise<UploadResponse> {
  const form = new FormData()
  form.append('file', file)
  form.append('expiresInDays', String(expiresInDays))
  if (password) form.append('password', password)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/files')
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total)
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(JSON.parse(xhr.responseText) as UploadResponse)
        return
      }
      notifyIfSessionExpired(xhr.status, token)
      reject(new ApiError(xhr.status, errorMessageFrom(xhr.responseText)))
    }
    xhr.onerror = () => reject(new ApiError(0, NETWORK_ERROR))
    xhr.send(form)
  })
}
