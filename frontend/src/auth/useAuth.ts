import { useContext } from 'react'
import { AuthContext, type AuthContextValue } from './AuthContext'

/** État de connexion et actions (login, logout). À utiliser sous <AuthProvider>. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth doit être utilisé à l’intérieur de <AuthProvider>.')
  }
  return context
}
