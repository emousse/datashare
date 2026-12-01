// Règles d'envoi (US01) : mêmes valeurs que le back-end (files.constants.ts),
// pour un retour immédiat. Le serveur revérifie toujours.

export const MAX_FILE_SIZE_BYTES = 1024 * 1024 * 1024
export const FILE_PASSWORD_MIN_LENGTH = 6
export const DEFAULT_EXPIRATION_DAYS = 7

export const FORBIDDEN_EXTENSIONS: readonly string[] = [
  '.exe',
  '.bat',
  '.cmd',
  '.com',
  '.msi',
  '.scr',
  '.sh',
  '.ps1',
  '.vbs',
  '.js',
  '.jar',
]

export const FILE_TOO_LARGE_MESSAGE = 'La taille des fichiers est limitée à 1 Go'
export const FORBIDDEN_TYPE_MESSAGE = 'Ce type de fichier n’est pas autorisé.'
export const EMPTY_FILE_MESSAGE = 'Le fichier est vide.'

/** Durée lisible : 1 → « une journée », 7 → « une semaine », sinon « N jours ». */
export function durationLabel(days: number): string {
  if (days === 1) return 'une journée'
  if (days === 7) return 'une semaine'
  return `${days} jours`
}

/** Choix proposés dans la liste « Expiration » (1 à 7 jours). */
export const EXPIRATION_OPTIONS = Array.from({ length: 7 }, (_, index) => {
  const days = index + 1
  const label = durationLabel(days)
  return { value: days, label: label.charAt(0).toUpperCase() + label.slice(1) }
})

/** Extension en minuscules, avec le point (« .pdf »), ou chaîne vide. */
function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot).toLowerCase() : ''
}

/** Message d'erreur si le fichier ne peut pas être envoyé, sinon `undefined`. */
export function validateFile(file: Pick<File, 'name' | 'size'>): string | undefined {
  if (file.size > MAX_FILE_SIZE_BYTES) return FILE_TOO_LARGE_MESSAGE
  if (FORBIDDEN_EXTENSIONS.includes(extensionOf(file.name))) return FORBIDDEN_TYPE_MESSAGE
  if (file.size === 0) return EMPTY_FILE_MESSAGE
  return undefined
}

const UNITS = ['o', 'Ko', 'Mo', 'Go'] as const

/** Taille lisible à la française : 2 726 297 → « 2,6 Mo ». */
export function formatFileSize(bytes: number): string {
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  const formatted = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(value)
  return `${formatted} ${UNITS[unit]}`
}
