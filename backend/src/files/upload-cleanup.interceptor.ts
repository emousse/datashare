import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import type { Request } from 'express';
import { catchError, from, mergeMap, Observable, throwError } from 'rxjs';
import { StorageService } from '../storage/storage.service';

export const FILE_TOO_LARGE_MESSAGE =
  'Le fichier dépasse la taille maximale de 1 Go.';

/**
 * À placer avant FileInterceptor (il l'enveloppe). Si une erreur survient
 * après l'écriture du fichier par Multer — validation des champs (pipe),
 * service… — le fichier est supprimé du disque : aucun fichier orphelin.
 * Traduit aussi l'erreur 413 de Multer (« File too large »).
 */
@Injectable()
export class UploadCleanupInterceptor implements NestInterceptor {
  constructor(private readonly storage: StorageService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();

    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          from(this.removeUploadedFile(request)).pipe(
            mergeMap(() => throwError(() => translate(error))),
          ),
        ),
      );
  }

  private async removeUploadedFile(request: Request): Promise<void> {
    if (request.file?.filename) {
      await this.storage.delete(request.file.filename);
    }
  }
}

function translate(error: unknown): unknown {
  return error instanceof PayloadTooLargeException
    ? new PayloadTooLargeException(FILE_TOO_LARGE_MESSAGE)
    : error;
}
