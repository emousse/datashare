import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from './user.entity';

/** Code d'erreur PostgreSQL d'une violation de contrainte UNIQUE. */
const PG_UNIQUE_VIOLATION = '23505';

export const EMAIL_ALREADY_USED = 'Cet email est déjà utilisé.';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /**
   * Crée un utilisateur. `passwordHash` doit déjà être hashé.
   * @throws ConflictException si l'email existe déjà.
   */
  async create(email: string, passwordHash: string): Promise<User> {
    if (await this.users.existsBy({ email })) {
      throw new ConflictException(EMAIL_ALREADY_USED);
    }
    try {
      const saved = await this.users.save(
        this.users.create({ email, passwordHash }),
      );
      return this.toPublic(saved);
    } catch (error) {
      // Deux inscriptions simultanées avec le même email : la contrainte
      // UNIQUE de la base tranche, on renvoie la même erreur métier.
      if (isUniqueViolation(error)) {
        throw new ConflictException(EMAIL_ALREADY_USED);
      }
      throw error;
    }
  }

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  /** Seule méthode qui charge le hash du mot de passe (pour la connexion). */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  /** Retire le hash de l'objet renvoyé par save(). */
  private toPublic(user: User): User {
    const { id, email, createdAt } = user;
    return Object.assign(new User(), { id, email, createdAt });
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === PG_UNIQUE_VIOLATION
  );
}
