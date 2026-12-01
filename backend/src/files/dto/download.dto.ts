import { IsOptional, IsString, MaxLength } from 'class-validator';

/** Métadonnées visibles avant téléchargement (US02), sans données sensibles. */
export class DownloadInfoDto {
  /** @example "rapport-été.pdf" */
  originalName: string;
  /** @example "application/pdf" */
  mimeType: string;
  /** @example 2726297 */
  sizeBytes: number;
  expiresAt: Date;
  /** Vrai si un mot de passe est demandé pour télécharger (US09). */
  passwordProtected: boolean;
}

/** Corps de POST /download/:token. */
export class DownloadRequestDto {
  /**
   * Requis seulement si le fichier est protégé.
   * @example "secret123"
   */
  @IsOptional()
  @IsString()
  @MaxLength(72)
  password?: string;
}
