import { apiFetch } from './client'

export interface User {
  id: string
  email: string
  createdAt: string
}

export interface Credentials {
  email: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  expiresIn: number
  user: User
}

/** US03 — POST /api/auth/register */
export function register(credentials: Credentials): Promise<User> {
  return apiFetch<User>('/auth/register', { method: 'POST', body: credentials })
}

/** US04 — POST /api/auth/login */
export function login(credentials: Credentials): Promise<LoginResponse> {
  return apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body: credentials,
  })
}

/** GET /api/auth/me — vérifie que le JWT est toujours valide. */
export function fetchCurrentUser(token: string): Promise<User> {
  return apiFetch<User>('/auth/me', { token })
}
