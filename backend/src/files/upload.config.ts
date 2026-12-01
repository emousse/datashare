import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { diskStorage } from 'multer';
import { extname } from 'node:path';
import { StorageService } from '../storage/storage.service';
import { FORBIDDEN_EXTENSIONS, MAX_FILE_SIZE_BYTES } from './files.constants';

export const FORBIDDEN_TYPE_MESSAGE = "Ce type de fichier n'est pas autorisé.";

/** Vrai si le nom de fichier se termine par une extension interdite (casse ignorée). */
export function hasForbiddenExtension(originalName: string): boolean {
  return FORBIDDEN_EXTENSIONS.includes(extname(originalName).toLowerCase());
}

/**
 * Configuration de Multer pour l'envoi de fichiers (US01).
 *
 * - Écriture directe sur le disque, au fil de l'eau : un fichier de 1 Go
 *   n'est jamais chargé en mémoire.
 * - Nom sur le disque = clé UUID générée par le serveur (jamais le nom d'origine).
 * - Au-delà de 1 Go, Multer interrompt l'envoi et supprime ce qui a été écrit ;
 *   Nest répond 413.
 * - Une extension interdite est refusée (415) avant toute écriture.
 */
export function createUploadOptions(storage: StorageService): MulterOptions {
  return {
    storage: diskStorage({
      destination: storage.directory,
      filename: (_request, _file, callback) =>
        callback(null, storage.generateKey()),
    }),
    limits: {
      fileSize: MAX_FILE_SIZE_BYTES,
      files: 1,
    },
    // Multer lit par défaut les noms de fichiers en latin-1 :
    // « rapport-été.pdf » deviendrait « rapport-Ã©tÃ©.pdf ».
    defParamCharset: 'utf8',
    fileFilter: (_request, file, callback) => {
      if (hasForbiddenExtension(file.originalname)) {
        callback(
          new UnsupportedMediaTypeException(FORBIDDEN_TYPE_MESSAGE),
          false,
        );
        return;
      }
      callback(null, true);
    },
  };
}
