import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { StorageService } from '../storage/storage.service';
import { StoredFile } from './file.entity';
import { FILE_NOT_FOUND_MESSAGE, FilesService } from './files.service';

const KEY = '3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a';

describe('FilesService.deleteOwned (US06)', () => {
  let service: FilesService;
  const calls: string[] = [];
  const repository = {
    findOneBy: jest.fn(),
    delete: jest.fn(() => {
      calls.push('base');
      return Promise.resolve();
    }),
  };
  const storage = {
    delete: jest.fn(() => {
      calls.push('disque');
      return Promise.resolve();
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    calls.length = 0;
    repository.findOneBy.mockResolvedValue(
      Object.assign(new StoredFile(), {
        id: 'f1',
        ownerId: 'user-1',
        storageKey: KEY,
      }),
    );
    const moduleRef = await Test.createTestingModule({
      providers: [
        FilesService,
        { provide: getRepositoryToken(StoredFile), useValue: repository },
        { provide: StorageService, useValue: storage },
        { provide: ConfigService, useValue: new ConfigService() },
      ],
    }).compile();
    service = moduleRef.get(FilesService);
  });

  it('cherche le fichier parmi ceux de l’utilisateur uniquement', async () => {
    await service.deleteOwned('f1', 'user-1');
    expect(repository.findOneBy).toHaveBeenCalledWith({
      id: 'f1',
      ownerId: 'user-1',
    });
  });

  it('supprime la ligne en base puis le fichier sur le disque', async () => {
    await service.deleteOwned('f1', 'user-1');

    expect(repository.delete).toHaveBeenCalledWith({ id: 'f1' });
    expect(storage.delete).toHaveBeenCalledWith(KEY);
    expect(calls).toEqual(['base', 'disque']);
  });

  it('répond 404 pour un fichier inexistant ou d’un autre utilisateur', async () => {
    repository.findOneBy.mockResolvedValue(null);

    await expect(service.deleteOwned('f1', 'pirate')).rejects.toThrow(
      new NotFoundException(FILE_NOT_FOUND_MESSAGE),
    );
    expect(repository.delete).not.toHaveBeenCalled();
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('réussit même si le disque échoue (la base fait foi), en journalisant', async () => {
    storage.delete.mockRejectedValueOnce(new Error('EACCES'));
    const log = jest
      .spyOn(service['logger'], 'error')
      .mockImplementation(() => undefined);

    await expect(service.deleteOwned('f1', 'user-1')).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('supprimé en base mais pas du disque'),
      expect.any(String),
    );
  });
});
