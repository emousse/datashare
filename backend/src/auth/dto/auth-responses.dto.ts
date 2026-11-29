/** Données publiques d'un utilisateur (jamais le hash du mot de passe). */
export class UserResponseDto {
  /** @example "3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a" */
  id: string;
  /** @example "lisa@datashare.fr" */
  email: string;
  createdAt: Date;
}

export class LoginResponseDto {
  /** JWT à envoyer dans l'en-tête `Authorization: Bearer <token>`. */
  accessToken: string;
  /**
   * Durée de validité du JWT, en secondes.
   * @example 3600
   */
  expiresIn: number;
  user: UserResponseDto;
}
