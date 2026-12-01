import { apiFetch, apiFetchBlob } from './client'

export interface DownloadInfo {
  originalName: string
  mimeType: string
  sizeBytes: number
  expiresAt: string
  passwordProtected: boolean
}

/** US02 — GET /api/download/:token (public). */
export function getDownloadInfo(token: string): Promise<DownloadInfo> {
  return apiFetch<DownloadInfo>(`/download/${encodeURIComponent(token)}`)
}

/**
 * US02 — POST /api/download/:token, mot de passe dans le corps (jamais dans l'URL).
 * Limite connue : le fichier est reçu en mémoire (Blob) avant d'être enregistré.
 */
export function fetchFileContent(token: string, password?: string): Promise<Blob> {
  return apiFetchBlob(`/download/${encodeURIComponent(token)}`, {
    method: 'POST',
    body: password ? { password } : {},
  })
}

/** Propose au navigateur d'enregistrer le contenu sous le nom d'origine. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // Laisse au navigateur le temps de démarrer l'enregistrement.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
