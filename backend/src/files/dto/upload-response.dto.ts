/** Réponse à un envoi réussi (201), conforme au contrat OpenAPI. */
export class UploadResponseDto {
  /** @example "3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a" */
  id: string;

  /**
   * Jeton public du lien de téléchargement.
   * @example "q8Jz3nV0cXf2LkP9wR4tY7uI1oA6sD5gH3jK0lZ8xC2"
   */
  token: string;

  /**
   * Lien à partager : page de téléchargement du front-end.
   * @example "http://localhost:5173/download/q8Jz3nV0cXf2LkP9wR4tY7uI1oA6sD5gH3jK0lZ8xC2"
   */
  downloadUrl: string;

  expiresAt: Date;
}
