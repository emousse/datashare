import { describe, expect, it } from 'vitest'
import {
  durationLabel,
  EXPIRATION_OPTIONS,
  formatFileSize,
  MAX_FILE_SIZE_BYTES,
  validateFile,
} from './fileRules'

describe('validateFile (US01)', () => {
  it('accepte un fichier ordinaire', () => {
    expect(validateFile({ name: 'rapport.pdf', size: 2048 })).toBeUndefined()
  })

  it('accepte exactement 1 Go, refuse au-delà', () => {
    expect(validateFile({ name: 'a.zip', size: MAX_FILE_SIZE_BYTES })).toBeUndefined()
    expect(validateFile({ name: 'a.zip', size: MAX_FILE_SIZE_BYTES + 1 })).toBe(
      'La taille des fichiers est limitée à 1 Go',
    )
  })

  it.each(['virus.exe', 'SETUP.EXE', 'script.sh', 'facture.pdf.js'])(
    'refuse « %s »',
    (name) => {
      expect(validateFile({ name, size: 10 })).toBe('Ce type de fichier n’est pas autorisé.')
    },
  )

  it('refuse un fichier vide', () => {
    expect(validateFile({ name: 'vide.txt', size: 0 })).toBe('Le fichier est vide.')
  })
})

describe('formatFileSize', () => {
  it.each([
    [512, '512 o'],
    [2048, '2 Ko'],
    [2_726_297, '2,6 Mo'],
    [3.1 * 1024 ** 3, '3,1 Go'],
  ])('%i octets → « %s »', (bytes, expected) => {
    expect(formatFileSize(bytes).replace(/\s/g, ' ')).toBe(expected)
  })
})

describe('durées d’expiration', () => {
  it('propose 1 à 7 jours avec des libellés lisibles', () => {
    expect(EXPIRATION_OPTIONS.map((option) => option.label)).toEqual([
      'Une journée',
      '2 jours',
      '3 jours',
      '4 jours',
      '5 jours',
      '6 jours',
      'Une semaine',
    ])
    expect(durationLabel(7)).toBe('une semaine')
  })
})
