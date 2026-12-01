import { describe, expect, it } from 'vitest'
import { daysUntil, expirationNotice, historyExpirationLabel } from './expiration'

// Mardi 1er décembre 2026, 22 h (heure locale).
const now = new Date(2026, 11, 1, 22, 0)

describe('daysUntil', () => {
  it('compte les jours calendaires, pas les tranches de 24 h', () => {
    // 3 heures plus tard, mais le lendemain : « demain ».
    expect(daysUntil(new Date(2026, 11, 2, 1, 0), now)).toBe(1)
    expect(daysUntil(new Date(2026, 11, 1, 23, 0), now)).toBe(0)
    expect(daysUntil(new Date(2026, 11, 8, 9, 0), now)).toBe(7)
  })
})

describe('historyExpirationLabel (US05)', () => {
  it.each([
    [new Date(2026, 11, 1, 21, 0), 'Expiré'],
    [new Date(2026, 11, 1, 23, 0), 'Expire aujourd’hui'],
    [new Date(2026, 11, 2, 10, 0), 'Expire demain'],
    [new Date(2026, 11, 3, 10, 0), 'Expire dans 2 jours'],
  ])('%s → « %s »', (expiresAt, label) => {
    expect(historyExpirationLabel(expiresAt, now)).toBe(label)
  })
})

describe('expirationNotice', () => {
  it.each([
    [new Date(2026, 11, 1, 23, 0), 'warning', 'Ce fichier expirera aujourd’hui.'],
    [new Date(2026, 11, 2, 10, 0), 'warning', 'Ce fichier expirera demain.'],
    [new Date(2026, 11, 4, 10, 0), 'info', 'Ce fichier expirera dans 3 jours.'],
  ])('%s → %s « %s »', (expiresAt, tone, message) => {
    expect(expirationNotice(expiresAt, now)).toEqual({ tone, message })
  })
})
