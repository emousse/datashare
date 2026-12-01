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
