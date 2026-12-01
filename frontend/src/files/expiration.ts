/** Nombre de jours calendaires entre aujourd'hui et la date d'expiration (heure locale). */
export function daysUntil(expiresAt: Date, now: Date = new Date()): number {
  const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  return Math.round((startOfDay(expiresAt) - startOfDay(now)) / (24 * 60 * 60 * 1000))
}

/** Libellé court de l'historique (maquette « Mon espace »). */
export function historyExpirationLabel(expiresAt: Date, now: Date = new Date()): string {
  if (expiresAt.getTime() <= now.getTime()) return 'Expiré'
  const days = daysUntil(expiresAt, now)
  if (days <= 0) return 'Expire aujourd’hui'
  if (days === 1) return 'Expire demain'
  return `Expire dans ${days} jours`
}

export interface ExpirationNotice {
  tone: 'info' | 'warning'
  message: string
}

/**
 * Message de la maquette « Télécharger un fichier » :
 * avertissement (orange) si le lien expire aujourd'hui ou demain, sinon info (bleu).
 */
export function expirationNotice(expiresAt: Date, now: Date = new Date()): ExpirationNotice {
  const days = daysUntil(expiresAt, now)
  if (days <= 0) return { tone: 'warning', message: 'Ce fichier expirera aujourd’hui.' }
  if (days === 1) return { tone: 'warning', message: 'Ce fichier expirera demain.' }
  return { tone: 'info', message: `Ce fichier expirera dans ${days} jours.` }
}
