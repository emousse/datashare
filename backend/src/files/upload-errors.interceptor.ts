import {
  CallHandler,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';

export const FILE_TOO_LARGE_MESSAGE =
  'Le fichier dépasse la taille maximale de 1 Go.';

/**
 * À placer avant FileInterceptor (il l'enveloppe) : traduit l'erreur 413
 * de Multer (« File too large ») en un message lisible.
 *
 * Qui supprime un fichier déjà écrit quand l'envoi échoue ?
 * - Multer : un fichier trop gros (413), interrompu en cours d'écriture ;
 * - NestJS (≥ 11.2, FileInterceptor) : un rejet par le ValidationPipe (400) ;
 * - FilesService.upload : toute erreur pendant l'enregistrement.
 * Vérifié par les tests e2e (aucun fichier orphelin).
 */
@Injectable()
export class UploadErrorsInterceptor implements NestInterceptor {
  intercept(_context: unknown, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof PayloadTooLargeException
              ? new PayloadTooLargeException(FILE_TOO_LARGE_MESSAGE)
              : error,
          ),
        ),
      );
  }
}
