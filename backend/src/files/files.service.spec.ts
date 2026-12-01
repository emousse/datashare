import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { StorageService } from '../storage/storage.service';
import { UploadFileDto } from './dto/upload-file.dto';
import { StoredFile } from './file.entity';
import {
  EMPTY_FILE_MESSAGE,
  FilesService,
  generateDownloadToken,
  NAME_TOO_LONG_MESSAGE,
} from './files.service';

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const STORAGE_KEY = '3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a';

describe('FilesService.upload (US01)', () => {
  let service: FilesService;
  const repository = {
    create: jest.fn((data: Partial<StoredFile>) =>
      Object.assign(new StoredFile(), data),
    ),
    save: jest.fn((file: StoredFile) =>
      Promise.resolve(Object.assign(file, { id: 'file-1' })),
    ),
  };
  const storage = { delete: jest.fn() };

  const multerFile = (overrides: Partial<Express.Multer.File> = {}) =>
    ({
      originalname: 'rapport-été.pdf',
      mimetype: 'application/pdf',
      size: 2048,
      filename: STORAGE_KEY,
      ...overrides,
    }) as Express.Multer.File;

  const dto = (fields: Partial<UploadFileDto> = {}) =>
    Object.assign(new UploadFileDto(), fields);

  const savedFile = () => repository.save.mock.calls[0][0];

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        FilesService,
        { provide: getRepositoryToken(StoredFile), useValue: repository },
        { provide: StorageService, useValue: storage },
        {
          provide: ConfigService,
          useValue: new ConfigService({
            FRONTEND_URL: 'https://datashare.test/',
          }),
        },
      ],
    }).compile();
    service = moduleRef.get(FilesService);
  });

  it('enregistre les métadonnées du fichier pour son propriétaire', async () => {
    await service.upload(multerFile(), dto(), 'user-1');

    expect(savedFile()).toMatchObject({
      ownerId: 'user-1',
      originalName: 'rapport-été.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      storageKey: STORAGE_KEY,
      passwordHash: null,
    });
  });

  it('renvoie un lien vers la page de téléchargement du front-end', async () => {
    const result = await service.upload(multerFile(), dto(), 'user-1');

    expect(result).toEqual({
      id: 'file-1',
      token: savedFile().downloadToken,
      downloadUrl: `https://datashare.test/download/${savedFile().downloadToken}`,
      expiresAt: savedFile().expiresAt,
    });
  });

  it.each([1, 3, 7])(
    'fait expirer le lien exactement %i jour(s) après l’envoi',
    async (days) => {
      await service.upload(multerFile(), dto({ expiresInDays: days }), 'u');

      const { uploadedAt, expiresAt } = savedFile();
      expect(expiresAt.getTime() - uploadedAt.getTime()).toBe(days * DAY_IN_MS);
    },
  );

  it('hache le mot de passe facultatif, jamais stocké en clair', async () => {
    await service.upload(multerFile(), dto({ password: 'secret' }), 'u');

    const { passwordHash } = savedFile();
    expect(passwordHash).not.toBe('secret');
    await expect(bcrypt.compare('secret', passwordHash!)).resolves.toBe(true);
  });

  it('utilise un type générique quand le navigateur n’en fournit pas', async () => {
    await service.upload(multerFile({ mimetype: '' }), dto(), 'u');
    expect(savedFile().mimeType).toBe('application/octet-stream');
  });

  it('supprime le fichier du disque si l’enregistrement en base échoue', async () => {
    repository.save.mockRejectedValueOnce(new Error('base indisponible'));

    await expect(service.upload(multerFile(), dto(), 'u')).rejects.toThrow(
      'base indisponible',
    );
    expect(storage.delete).toHaveBeenCalledWith(STORAGE_KEY);
  });

  it.each([
    ['vide', { size: 0 }, EMPTY_FILE_MESSAGE],
    [
      'au nom trop long',
      { originalname: `${'a'.repeat(252)}.pdf` },
      NAME_TOO_LONG_MESSAGE,
    ],
  ])(
    'refuse un fichier %s (400) et le supprime du disque',
    async (_cas, overrides, message) => {
      await expect(
        service.upload(multerFile(overrides), dto(), 'u'),
      ).rejects.toThrow(new BadRequestException(message));
      expect(repository.save).not.toHaveBeenCalled();
      expect(storage.delete).toHaveBeenCalledWith(STORAGE_KEY);
    },
  );
});

describe('generateDownloadToken', () => {
  it('produit 43 caractères utilisables dans une URL', () => {
    expect(generateDownloadToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('ne produit jamais deux fois le même jeton', () => {
    const tokens = new Set(Array.from({ length: 1000 }, generateDownloadToken));
    expect(tokens.size).toBe(1000);
  });
});
