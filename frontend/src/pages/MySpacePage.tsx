import { useAuth } from '../auth/useAuth'
import AuthCard from '../components/AuthCard'

/** Espace personnel (US05, étape 4). Page provisoire réservée aux connectés. */
export default function MySpacePage() {
  const { user } = useAuth()
  return (
    <AuthCard title="Mon espace">
      <p>
        Connecté en tant que <strong>{user?.email}</strong>.
      </p>
      <p>L’historique de tes fichiers arrivera ici.</p>
    </AuthCard>
  )
}
