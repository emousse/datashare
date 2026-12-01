import {
  GoneException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import type { ReadStream } from 'node:fs';
import { Repository } from 'typeorm';
import { StorageService } from '../storage/storage.service';
import { DownloadInfoDto } from './dto/download.dto';
import { StoredFile } from './file.entity';

/** Format d'un jeton : 43 caractères base64url (voir generateDownloadToken). */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const LINK_NOT_FOUND_MESSAGE = "Ce lien de téléchargement n'existe pas.";
export const LINK_EXPIRED_MESSAGE =
  "Ce fichier n'est plus disponible en téléchargement car il a expiré.";
export const PASSWORD_REQUIRED_MESSAGE =
  'Ce fichier est protégé par un mot de passe.';
export const WRONG_PASSWORD_MESSAGE = 'Mot de passe incorrect.';

export interface DownloadableFile {
  file: StoredFile;
  stream: ReadStream;
}

/** US02 — téléchargement public via le lien (jeton), sans compte. */
@Injectable()
export class DownloadService {
  private readonly logger = new Logger(DownloadService.name);

  constructor(
    @InjectRepository(StoredFile)
    private readonly files: Repository<StoredFile>,
    private readonly storage: StorageService,
  ) {}

  /** Métadonnées affichées avant le téléchargement. */
  async getInfo(token: string): Promise<DownloadInfoDto> {
    const file = await this.findValidFile(token);
    return {
      originalName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      expiresAt: file.expiresAt,
      passwordProtected: file.passwordHash !== null,
    };
  }

  /**
   * Vérifie le lien et le mot de passe éventuel, puis ouvre le fichier en flux.
   * @throws NotFoundException (404) lien inconnu ou fichier absent du disque
   * @throws GoneException (410) lien expiré
   * @throws UnauthorizedException (401) mot de passe manquant ou faux
   */
  async open(token: string, password?: string): Promise<DownloadableFile> {
    const file = await this.findValidFile(token);

    if (file.passwordHash !== null) {
      if (!password) {
        throw new UnauthorizedException(PASSWORD_REQUIRED_MESSAGE);
      }
      if (!(await bcrypt.compare(password, file.passwordHash))) {
        throw new UnauthorizedException(WRONG_PASSWORD_MESSAGE);
      }
    }

    if (!(await this.storage.exists(file.storageKey))) {
      // Incohérence base / disque : à surveiller, mais rien à montrer à l'utilisateur.
      this.logger.error(`Fichier absent du disque : ${file.id}`);
      throw new NotFoundException(LINK_NOT_FOUND_MESSAGE);
    }

    return { file, stream: this.storage.openReadStream(file.storageKey) };
  }

  /** Fichier correspondant au jeton, s'il existe et n'a pas expiré. */
  private async findValidFile(token: string): Promise<StoredFile> {
    // Un jeton mal formé ne peut pas exister : inutile d'interroger la base.
    const file = TOKEN_PATTERN.test(token)
      ? await this.files
          .createQueryBuilder('file')
          .addSelect('file.passwordHash')
          .where('file.downloadToken = :token', { token })
          .getOne()
      : null;

    if (!file) {
      throw new NotFoundException(LINK_NOT_FOUND_MESSAGE);
    }
    if (file.expiresAt.getTime() <= Date.now()) {
      throw new GoneException(LINK_EXPIRED_MESSAGE);
    }
    return file;
  }
}
