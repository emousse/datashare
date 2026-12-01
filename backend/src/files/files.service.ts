import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { BCRYPT_ROUNDS } from '../auth/auth.service';
import { StorageService } from '../storage/storage.service';
import type { FileStatusFilter, FileSummaryDto } from './dto/file-list.dto';
import { UploadFileDto } from './dto/upload-file.dto';
import { UploadResponseDto } from './dto/upload-response.dto';
import { StoredFile } from './file.entity';

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const MAX_NAME_LENGTH = 255;

export const EMPTY_FILE_MESSAGE = 'Le fichier est vide.';
export const FILE_NOT_FOUND_MESSAGE = 'Fichier introuvable.';
export const NAME_TOO_LONG_MESSAGE = `Le nom du fichier ne doit pas dépasser ${MAX_NAME_LENGTH} caractères.`;

/**
 * Jeton de téléchargement : 32 octets du générateur aléatoire sécurisé,
 * encodés en base64url (43 caractères utilisables tels quels dans une URL).
 */
export function generateDownloadToken(): string {
  return randomBytes(32).toString('base64url');
}

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    @InjectRepository(StoredFile)
    private readonly files: Repository<StoredFile>,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  /**
   * US01 — enregistre un fichier déjà écrit sur le disque par Multer.
   * Tout ou rien : en cas d'échec, le fichier est supprimé du disque.
   */
  async upload(
    file: Express.Multer.File,
    dto: UploadFileDto,
    ownerId: string,
  ): Promise<UploadResponseDto> {
    try {
      if (file.size === 0) {
        throw new BadRequestException(EMPTY_FILE_MESSAGE);
      }
      if (file.originalname.length > MAX_NAME_LENGTH) {
        throw new BadRequestException(NAME_TOO_LONG_MESSAGE);
      }

      // Les deux dates partent du même instant : la contrainte CHECK
      // « expires_at <= uploaded_at + 7 jours » ne dépend d'aucune horloge.
      const uploadedAt = new Date();
      const expiresAt = new Date(
        uploadedAt.getTime() + dto.expiresInDays * DAY_IN_MS,
      );

      const saved = await this.files.save(
        this.files.create({
          ownerId,
          originalName: file.originalname,
          mimeType: file.mimetype || 'application/octet-stream',
          sizeBytes: file.size,
          storageKey: file.filename,
          downloadToken: generateDownloadToken(),
          passwordHash: dto.password
            ? await bcrypt.hash(dto.password, BCRYPT_ROUNDS)
            : null,
          uploadedAt,
          expiresAt,
        }),
      );

      return {
        id: saved.id,
        token: saved.downloadToken,
        downloadUrl: this.downloadUrl(saved.downloadToken),
        expiresAt: saved.expiresAt,
      };
    } catch (error) {
      await this.storage.delete(file.filename);
      throw error;
    }
  }

  /**
   * US05 — historique de l'utilisateur connecté, du plus récent au plus ancien.
   * Le filtre sur le propriétaire est fait en SQL : impossible de voir les
   * fichiers d'un autre utilisateur.
   */
  async listForOwner(
    ownerId: string,
    status: FileStatusFilter,
  ): Promise<FileSummaryDto[]> {
    const query = this.files
      .createQueryBuilder('file')
      // Chargé seulement pour savoir si le fichier est protégé, jamais renvoyé.
      .addSelect('file.passwordHash')
      .where('file.ownerId = :ownerId', { ownerId })
      .orderBy('file.uploadedAt', 'DESC');

    if (status === 'active') {
      query.andWhere('file.expiresAt > now()');
    } else if (status === 'expired') {
      query.andWhere('file.expiresAt <= now()');
    }

    const now = Date.now();
    return (await query.getMany()).map((file) => ({
      id: file.id,
      originalName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      uploadedAt: file.uploadedAt,
      expiresAt: file.expiresAt,
      status: file.expiresAt.getTime() > now ? 'active' : 'expired',
      downloadUrl: this.downloadUrl(file.downloadToken),
      passwordProtected: file.passwordHash !== null,
    }));
  }

  /**
   * US06 — supprime définitivement un fichier de l'utilisateur : métadonnées
   * puis contenu sur le disque.
   *
   * Un fichier d'un autre utilisateur répond 404, comme un fichier inexistant :
   * on ne révèle pas qu'il existe.
   *
   * La base fait foi : la ligne est supprimée d'abord, le lien ne fonctionne
   * plus immédiatement. Si l'effacement du disque échoue ensuite, l'erreur est
   * journalisée (fichier orphelin à nettoyer) sans faire échouer la demande.
   */
  async deleteOwned(id: string, ownerId: string): Promise<void> {
    const file = await this.files.findOneBy({ id, ownerId });
    if (!file) {
      throw new NotFoundException(FILE_NOT_FOUND_MESSAGE);
    }

    await this.files.delete({ id: file.id });
    try {
      await this.storage.delete(file.storageKey);
    } catch (error) {
      this.logger.error(
        `Fichier ${file.id} supprimé en base mais pas du disque (${file.storageKey})`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /** Lien vers la page de téléchargement du front-end (US02). */
  private downloadUrl(token: string): string {
    const frontendUrl = this.config.get<string>(
      'FRONTEND_URL',
      'http://localhost:5173',
    );
    return `${frontendUrl.replace(/\/$/, '')}/download/${token}`;
  }
}
