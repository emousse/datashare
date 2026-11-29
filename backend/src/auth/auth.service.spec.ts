import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { User } from '../users/user.entity';
import { EMAIL_ALREADY_USED, UsersService } from '../users/users.service';
import {
  AuthService,
  BCRYPT_ROUNDS,
  INVALID_CREDENTIALS,
} from './auth.service';

// Le vrai bcrypt est utilisé, mais `compare` est enveloppé dans un jest.fn()
// pour pouvoir vérifier qu'il est appelé.
jest.mock('bcrypt', () => {
  const actual = jest.requireActual<typeof import('bcrypt')>('bcrypt');
  return {
    ...actual,
    compare: jest.fn((data: string, encrypted: string) =>
      actual.compare(data, encrypted),
    ),
  };
});

describe('AuthService', () => {
  let service: AuthService;
  let jwt: JwtService;
  const users = {
    create: jest.fn(),
    findByEmailWithPassword: jest.fn(),
  };

  const createdAt = new Date('2026-11-29T10:00:00Z');

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: JwtService, useValue: new JwtService({ secret: 'test' }) },
        { provide: ConfigService, useValue: new ConfigService() },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
    jwt = moduleRef.get(JwtService);
  });

  describe('register (US03)', () => {
    it('enregistre un hash bcrypt salé, jamais le mot de passe en clair', async () => {
      users.create.mockImplementation((email: string) =>
        Object.assign(new User(), { id: 'u1', email, createdAt }),
      );

      const result = await service.register({
        email: 'lisa@datashare.fr',
        password: 'motdepasse123',
      });

      const [email, hash] = users.create.mock.calls[0] as [string, string];
      expect(email).toBe('lisa@datashare.fr');
      expect(hash).not.toBe('motdepasse123');
      expect(hash).toMatch(new RegExp(`^\\$2b\\$${BCRYPT_ROUNDS}\\$`));
      await expect(bcrypt.compare('motdepasse123', hash)).resolves.toBe(true);
      expect(result).toEqual({
        id: 'u1',
        email: 'lisa@datashare.fr',
        createdAt,
      });
    });

    it('génère un hash différent pour un même mot de passe (sel aléatoire)', async () => {
      users.create.mockResolvedValue(new User());
      const dto = { email: 'a@b.fr', password: 'motdepasse123' };

      await service.register(dto);
      await service.register(dto);

      const [[, hash1], [, hash2]] = users.create.mock.calls as [
        [string, string],
        [string, string],
      ];
      expect(hash1).not.toBe(hash2);
    });

    it("propage l'erreur 409 quand l'email est déjà utilisé", async () => {
      users.create.mockRejectedValue(new ConflictException(EMAIL_ALREADY_USED));

      await expect(
        service.register({
          email: 'lisa@datashare.fr',
          password: 'motdepasse123',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('login (US04)', () => {
    const password = 'motdepasse123';
    let existingUser: User;

    beforeAll(async () => {
      existingUser = Object.assign(new User(), {
        id: 'u1',
        email: 'lisa@datashare.fr',
        createdAt,
        passwordHash: await bcrypt.hash(password, 4),
      });
    });

    it('renvoie un JWT signé contenant id et email', async () => {
      users.findByEmailWithPassword.mockResolvedValue(existingUser);

      const result = await service.login({
        email: 'lisa@datashare.fr',
        password,
      });

      const payload = await jwt.verifyAsync<{ sub: string; email: string }>(
        result.accessToken,
      );
      expect(payload).toMatchObject({ sub: 'u1', email: 'lisa@datashare.fr' });
      expect(result.expiresIn).toBe(3600);
      expect(result.user).toEqual({
        id: 'u1',
        email: 'lisa@datashare.fr',
        createdAt,
      });
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('refuse un mauvais mot de passe (401)', async () => {
      users.findByEmailWithPassword.mockResolvedValue(existingUser);

      await expect(
        service.login({ email: 'lisa@datashare.fr', password: 'mauvais-mdp' }),
      ).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS));
    });

    it('refuse un email inconnu avec le même message (401)', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      const compare = jest.mocked(bcrypt.compare);

      await expect(
        service.login({ email: 'inconnu@datashare.fr', password }),
      ).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS));
      // Le mot de passe est quand même comparé (temps de réponse identique).
      expect(compare).toHaveBeenCalled();
    });
  });
});
