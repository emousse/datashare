import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import {
  FILE_TOO_LARGE_MESSAGE,
  UploadErrorsInterceptor,
} from './upload-errors.interceptor';

describe('UploadErrorsInterceptor', () => {
  const interceptor = new UploadErrorsInterceptor();
  const failing = (error: Error) => ({ handle: () => throwError(() => error) });

  it('laisse passer une réponse réussie', async () => {
    await expect(
      lastValueFrom(
        interceptor.intercept(null, { handle: () => of({ id: 'file-1' }) }),
      ),
    ).resolves.toEqual({ id: 'file-1' });
  });

  it("traduit l'erreur 413 de Multer en français", async () => {
    await expect(
      lastValueFrom(
        interceptor.intercept(
          null,
          failing(new PayloadTooLargeException('File too large')),
        ),
      ),
    ).rejects.toThrow(new PayloadTooLargeException(FILE_TOO_LARGE_MESSAGE));
  });

  it('laisse les autres erreurs inchangées', async () => {
    const error = new BadRequestException('Aucun fichier envoyé.');
    await expect(
      lastValueFrom(interceptor.intercept(null, failing(error))),
    ).rejects.toBe(error);
  });
});
