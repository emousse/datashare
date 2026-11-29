/** Contenu du JWT. `sub` (subject) = identifiant de l'utilisateur. */
export interface JwtPayload {
  sub: string;
  email: string;
}

/** Utilisateur authentifié, attaché à la requête par JwtAuthGuard. */
export interface AuthenticatedUser {
  id: string;
  email: string;
}
