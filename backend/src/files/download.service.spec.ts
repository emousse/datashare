import {
  GoneException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { StorageService } from '../storage/storage.service';
import { contentDisposition } from './download.controller';
import {
  DownloadService,
  LINK_EXPIRED_MESSAGE,
  LINK_NOT_FOUND_MESSAGE,
  PASSWORD_REQUIRED_MESSAGE,
  WRONG_PASSWORD_MESSAGE,
} from './download.service';
import { StoredFile } from './file.entity';

const TOKEN = 'q8Jz3nV0cXf2LkP9wR4tY7uI1oA6sD5gH3jK0lZ8xC2';
const HOUR = 60 * 60 * 1000;

describe('DownloadService (US02)', () => {
  let service: DownloadService;
  let found: StoredFile | null;
  const queryBuilder = {
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(() => Promise.resolve(found)),
  };
  const repository = { createQueryBuilder: jest.fn(() => queryBuilder) };
  const storage = {
    exists: jest.fn(() => Promise.resolve(true)),
    openReadStream: jest.fn(() => 'flux'),
  };

  const storedFile = (fields: Partial<StoredFile> = {}) =>
    Object.assign(new StoredFile(), {
      id: 'f1',
      originalName: 'rapport.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      storageKey: '3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a',
      passwordHash: null,
      expiresAt: new Date(Date.now() + 24 * HOUR),
      ...fields,
    });

  beforeEach(async () => {
    jest.clearAllMocks();
    found = storedFile();
    const moduleRef = await Test.createTestingModule({
      providers: [
        DownloadService,
        { provide: getRepositoryToken(StoredFile), useValue: repository },
        { provide: StorageService, useValue: storage },
      ],
    }).compile();
    service = moduleRef.get(DownloadService);
  });

  describe('getInfo', () => {
    it('renvoie les métadonnées sans le hash du mot de passe', async () => {
      found = storedFile({ passwordHash: 'hash' });

      await expect(service.getInfo(TOKEN)).resolves.toEqual({
        originalName: 'rapport.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 2048,
        expiresAt: found.expiresAt,
        passwordProtected: true,
      });
    });

    it('répond 404 pour un jeton inconnu', async () => {
      found = null;
      await expect(service.getInfo(TOKEN)).rejects.toThrow(
        new NotFoundException(LINK_NOT_FOUND_MESSAGE),
      );
    });

    it('répond 404 sans interroger la base pour un jeton mal formé', async () => {
      await expect(service.getInfo('../../etc')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('répond 410 pour un lien expiré', async () => {
      found = storedFile({ expiresAt: new Date(Date.now() - HOUR) });
      await expect(service.getInfo(TOKEN)).rejects.toThrow(
        new GoneException(LINK_EXPIRED_MESSAGE),
      );
    });
  });

  describe('open', () => {
    it('ouvre le fichier en flux quand il n’est pas protégé', async () => {
      const result = await service.open(TOKEN);
      expect(result.file).toBe(found);
      expect(storage.openReadStream).toHaveBeenCalledWith(found!.storageKey);
    });

    describe('fichier protégé par mot de passe (US09)', () => {
      beforeEach(async () => {
        found = storedFile({ passwordHash: await bcrypt.hash('secret', 4) });
      });

      it('exige le mot de passe (401)', async () => {
        await expect(service.open(TOKEN)).rejects.toThrow(
          new UnauthorizedException(PASSWORD_REQUIRED_MESSAGE),
        );
        expect(storage.openReadStream).not.toHaveBeenCalled();
      });

      it('refuse un mauvais mot de passe (401)', async () => {
        await expect(service.open(TOKEN, 'faux')).rejects.toThrow(
          new UnauthorizedException(WRONG_PASSWORD_MESSAGE),
        );
        expect(storage.openReadStream).not.toHaveBeenCalled();
      });

      it('ouvre le fichier avec le bon mot de passe', async () => {
        await expect(service.open(TOKEN, 'secret')).resolves.toMatchObject({
          stream: 'flux',
        });
      });
    });

    it('répond 404 si le fichier a disparu du disque', async () => {
      storage.exists.mockResolvedValueOnce(false);
      await expect(service.open(TOKEN)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});

describe('contentDisposition', () => {
  it('force le téléchargement et encode les noms accentués (RFC 6266)', () => {
    expect(contentDisposition('rapport-été.pdf')).toBe(
      `attachment; filename="rapport-_t_.pdf"; filename*=UTF-8''rapport-%C3%A9t%C3%A9.pdf`,
    );
  });

  it('neutralise les guillemets qui casseraient l’en-tête', () => {
    expect(contentDisposition('a"b.txt')).toContain('filename="a_b.txt"');
  });
});
