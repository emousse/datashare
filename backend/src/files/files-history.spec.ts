import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StorageService } from '../storage/storage.service';
import { ListFilesQueryDto } from './dto/file-list.dto';
import { StoredFile } from './file.entity';
import { FilesService } from './files.service';

const HOUR = 60 * 60 * 1000;

describe('FilesService.listForOwner (US05)', () => {
  let service: FilesService;
  let rows: StoredFile[];
  const queryBuilder = {
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(() => Promise.resolve(rows)),
  };
  const repository = { createQueryBuilder: jest.fn(() => queryBuilder) };

  const stored = (fields: Partial<StoredFile>) =>
    Object.assign(new StoredFile(), {
      id: 'f1',
      ownerId: 'user-1',
      originalName: 'rapport.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      storageKey: '3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a',
      downloadToken: 'jeton',
      passwordHash: null,
      uploadedAt: new Date(Date.now() - HOUR),
      expiresAt: new Date(Date.now() + HOUR),
      ...fields,
    });

  beforeEach(async () => {
    jest.clearAllMocks();
    rows = [];
    const moduleRef = await Test.createTestingModule({
      providers: [
        FilesService,
        { provide: getRepositoryToken(StoredFile), useValue: repository },
        { provide: StorageService, useValue: {} },
        {
          provide: ConfigService,
          useValue: new ConfigService({
            FRONTEND_URL: 'https://datashare.test',
          }),
        },
      ],
    }).compile();
    service = moduleRef.get(FilesService);
  });

  it('ne cherche que les fichiers du propriétaire, du plus récent au plus ancien', async () => {
    await service.listForOwner('user-1', 'all');

    expect(queryBuilder.where).toHaveBeenCalledWith('file.ownerId = :ownerId', {
      ownerId: 'user-1',
    });
    expect(queryBuilder.orderBy).toHaveBeenCalledWith(
      'file.uploadedAt',
      'DESC',
    );
    expect(queryBuilder.andWhere).not.toHaveBeenCalled();
  });

  it.each([
    ['active', 'file.expiresAt > now()'],
    ['expired', 'file.expiresAt <= now()'],
  ] as const)('filtre « %s » en SQL', async (status, condition) => {
    await service.listForOwner('user-1', status);
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(condition);
  });

  it('calcule l’état, le lien et la protection, sans données sensibles', async () => {
    rows = [
      stored({ id: 'a', downloadToken: 'tokA', passwordHash: 'hash' }),
      stored({ id: 'b', expiresAt: new Date(Date.now() - HOUR) }),
    ];

    const [active, expired] = await service.listForOwner('user-1', 'all');

    expect(active).toEqual({
      id: 'a',
      originalName: 'rapport.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      uploadedAt: rows[0].uploadedAt,
      expiresAt: rows[0].expiresAt,
      status: 'active',
      downloadUrl: 'https://datashare.test/download/tokA',
      passwordProtected: true,
    });
    expect(expired).toMatchObject({
      status: 'expired',
      passwordProtected: false,
    });
    for (const summary of [active, expired]) {
      expect(summary).not.toHaveProperty('passwordHash');
      expect(summary).not.toHaveProperty('storageKey');
      expect(summary).not.toHaveProperty('ownerId');
    }
  });
});

describe('ListFilesQueryDto', () => {
  const check = async (query: Record<string, string>) => {
    const dto = plainToInstance(ListFilesQueryDto, query);
    return { dto, errors: await validate(dto) };
  };

  it('affiche les fichiers actifs par défaut', async () => {
    const { dto, errors } = await check({});
    expect(errors).toEqual([]);
    expect(dto.status).toBe('active');
  });

  it('refuse un filtre inconnu', async () => {
    const { errors } = await check({ status: 'oups' });
    expect(errors.map((error) => error.property)).toEqual(['status']);
  });
});
