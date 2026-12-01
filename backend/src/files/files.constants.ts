/** Règles métier de l'envoi de fichiers (US01). */

/** Taille maximale d'un fichier : 1 Go. */
export const MAX_FILE_SIZE_BYTES = 1024 * 1024 * 1024;

/** Durée de validité d'un lien, en jours. */
export const DEFAULT_EXPIRATION_DAYS = 7;
export const MIN_EXPIRATION_DAYS = 1;
export const MAX_EXPIRATION_DAYS = 7;

/** Longueur minimale du mot de passe facultatif d'un fichier. */
export const FILE_PASSWORD_MIN_LENGTH = 6;
