import { createContext } from 'react'
import type { Credentials, User } from '../api/auth'

export type AuthStatus = 'checking' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  token: string | null
  login: (credentials: Credentials) => Promise<void>
  /** Retourne à l'accueil puis efface la session. */
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
