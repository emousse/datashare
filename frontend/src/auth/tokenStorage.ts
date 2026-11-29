// Le JWT est gardé dans le localStorage pour rester connecté au rechargement.
// Risque : un script injecté (XSS) pourrait le lire. Limité par l'échappement
// automatique de React et la courte durée de vie du JWT (1 h). Voir SECURITY.md.

const TOKEN_KEY = 'datashare.token'

export function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null // stockage bloqué (navigation privée stricte…)
  }
}

export function saveToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    /* la session ne survivra simplement pas au rechargement */
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* rien à faire */
  }
}
