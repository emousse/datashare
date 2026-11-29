import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { User } from './user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  const repository = {
    existsBy: jest.fn(),
    create: jest.fn((data: Partial<User>) => Object.assign(new User(), data)),
    save: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repository },
      ],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it("crée l'utilisateur et ne renvoie pas le hash", async () => {
    repository.existsBy.mockResolvedValue(false);
    repository.save.mockImplementation((user: User) => ({
      ...user,
      id: 'u1',
      createdAt: new Date(),
    }));

    const user = await service.create('lisa@datashare.fr', 'hash');

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'lisa@datashare.fr',
        passwordHash: 'hash',
      }),
    );
    expect(user).toMatchObject({ id: 'u1', email: 'lisa@datashare.fr' });
    expect(user.passwordHash).toBeUndefined();
  });

  it("refuse un email déjà utilisé sans tenter l'insertion (409)", async () => {
    repository.existsBy.mockResolvedValue(true);

    await expect(
      service.create('lisa@datashare.fr', 'hash'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('transforme une violation de contrainte UNIQUE (inscriptions simultanées) en 409', async () => {
    repository.existsBy.mockResolvedValue(false);
    repository.save.mockRejectedValue(
      new QueryFailedError(
        'INSERT',
        [],
        Object.assign(new Error(), { code: '23505' }),
      ),
    );

    await expect(
      service.create('lisa@datashare.fr', 'hash'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('laisse remonter les autres erreurs de base de données', async () => {
    repository.existsBy.mockResolvedValue(false);
    repository.save.mockRejectedValue(new Error('connexion perdue'));

    await expect(service.create('lisa@datashare.fr', 'hash')).rejects.toThrow(
      'connexion perdue',
    );
  });
});
