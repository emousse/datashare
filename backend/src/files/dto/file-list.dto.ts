import { IsIn, IsOptional } from 'class-validator';

export const FILE_STATUS_FILTERS = ['all', 'active', 'expired'] as const;
export type FileStatusFilter = (typeof FILE_STATUS_FILTERS)[number];

/** Paramètres de GET /files (US05). */
export class ListFilesQueryDto {
  /**
   * Filtre « Tous / Actifs / Expirés » de la maquette.
   * Par défaut, seuls les fichiers non expirés (règle de gestion US06).
   */
  @IsOptional()
  @IsIn(FILE_STATUS_FILTERS, {
    message: 'Le filtre doit valoir all, active ou expired.',
  })
  status: FileStatusFilter = 'active';
}

/** Une ligne de l'historique : jamais le hash du mot de passe ni la clé de stockage. */
export class FileSummaryDto {
  /** @example "3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a" */
  id: string;
  /** @example "rapport-été.pdf" */
  originalName: string;
  /** @example "application/pdf" */
  mimeType: string;
  /** @example 2726297 */
  sizeBytes: number;
  uploadedAt: Date;
  expiresAt: Date;
  /** Calculé à partir de expiresAt (non stocké en base). */
  status: 'active' | 'expired';
  downloadUrl: string;
  passwordProtected: boolean;
}
