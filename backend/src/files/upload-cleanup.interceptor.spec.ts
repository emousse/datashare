import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  PayloadTooLargeException,
} from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { StorageService } from '../storage/storage.service';
import {
  FILE_TOO_LARGE_MESSAGE,
  UploadCleanupInterceptor,
} from './upload-cleanup.interceptor';

describe('UploadCleanupInterceptor', () => {
  const storage = { delete: jest.fn() };
  const interceptor = new UploadCleanupInterceptor(
    storage as unknown as StorageService,
  );
  const KEY = '3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a';

  const contextWith = (file?: Partial<Express.Multer.File>) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ file }) }),
    }) as ExecutionContext;
  const failing = (error: Error): CallHandler => ({
    handle: () => throwError(() => error),
  });

  beforeEach(() => jest.clearAllMocks());

  it('ne fait rien quand la requête réussit', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(contextWith({ filename: KEY }), {
        handle: () => of({ id: 'file-1' }),
      }),
    );
    expect(result).toEqual({ id: 'file-1' });
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('supprime le fichier déjà écrit si la validation échoue', async () => {
    const error = new BadRequestException(['password trop court']);

    await expect(
      lastValueFrom(
        interceptor.intercept(contextWith({ filename: KEY }), failing(error)),
      ),
    ).rejects.toBe(error);
    expect(storage.delete).toHaveBeenCalledWith(KEY);
  });

  it("ne tente rien quand aucun fichier n'a été écrit", async () => {
    await expect(
      lastValueFrom(
        interceptor.intercept(contextWith(), failing(new Error('refusé'))),
      ),
    ).rejects.toThrow('refusé');
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it("traduit l'erreur 413 de Multer en français", async () => {
    await expect(
      lastValueFrom(
        interceptor.intercept(
          contextWith(),
          failing(new PayloadTooLargeException('File too large')),
        ),
      ),
    ).rejects.toThrow(new PayloadTooLargeException(FILE_TOO_LARGE_MESSAGE));
  });
});
