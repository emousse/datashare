import { apiFetch } from './client'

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

/** US01 — POST /api/files (multipart/form-data). */
export function uploadFile(
  { file, expiresInDays, password }: UploadRequest,
  token: string,
): Promise<UploadResponse> {
  const form = new FormData()
  form.append('file', file)
  form.append('expiresInDays', String(expiresInDays))
  if (password) form.append('password', password)
  return apiFetch<UploadResponse>('/files', { method: 'POST', body: form, token })
}
