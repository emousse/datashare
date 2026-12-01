import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { StorageService } from '../storage/storage.service';
import { StoredFile } from './file.entity';
import { PURGE_BATCH_SIZE, PurgeService } from './purge.service';

const file = (n: number) =>
  Object.assign(new StoredFile(), { id: `f${n}`, storageKey: `key-${n}` });

describe('PurgeService (US10)', () => {
  let service: PurgeService;
  const calls: string[] = [];
  const repository = {
    find: jest.fn(),
    delete: jest.fn(() => {
      calls.push('base');
      return Promise.resolve();
    }),
  };
  const storage = {
    delete: jest.fn((key: string) => {
      calls.push(`disque:${key}`);
      return Promise.resolve();
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    calls.length = 0;
    const moduleRef = await Test.createTestingModule({
      providers: [
        PurgeService,
        { provide: getRepositoryToken(StoredFile), useValue: repository },
        { provide: StorageService, useValue: storage },
      ],
    }).compile();
    service = moduleRef.get(PurgeService);
  });

  it('ne fait rien quand aucun fichier n’a expiré', async () => {
    repository.find.mockResolvedValueOnce([]);

    await expect(service.purgeExpired()).resolves.toBe(0);
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('supprime les expirés par lots : base d’abord, puis disque', async () => {
    const firstBatch = Array.from({ length: PURGE_BATCH_SIZE }, (_, i) =>
      file(i),
    );
    repository.find
      .mockResolvedValueOnce(firstBatch)
      .mockResolvedValueOnce([file(999)])
      .mockResolvedValueOnce([]);

    await expect(service.purgeExpired()).resolves.toBe(PURGE_BATCH_SIZE + 1);

    expect(repository.find).toHaveBeenCalledTimes(3);
    expect(repository.find.mock.calls[0][0]).toMatchObject({
      take: PURGE_BATCH_SIZE,
    });
    expect(storage.delete).toHaveBeenCalledTimes(PURGE_BATCH_SIZE + 1);
    expect(calls[0]).toBe('base');
    expect(calls.at(-2)).toBe('base');
    expect(calls.at(-1)).toBe('disque:key-999');
  });

  it('continue et journalise si un fichier ne peut pas être effacé du disque', async () => {
    repository.find
      .mockResolvedValueOnce([file(1), file(2)])
      .mockResolvedValueOnce([]);
    storage.delete.mockRejectedValueOnce(new Error('EACCES'));
    const log = jest
      .spyOn(service['logger'], 'error')
      .mockImplementation(() => undefined);

    await expect(service.purgeExpired()).resolves.toBe(2);
    expect(storage.delete).toHaveBeenCalledWith('key-2');
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('la tâche planifiée journalise le nombre de fichiers purgés', async () => {
    repository.find.mockResolvedValueOnce([file(1)]).mockResolvedValueOnce([]);
    const log = jest
      .spyOn(service['logger'], 'log')
      .mockImplementation(() => undefined);

    await service.runScheduledPurge();

    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ purged: 1, durationMs: expect.any(Number) }),
    );
  });
});
