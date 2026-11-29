import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { LoginResponseDto, UserResponseDto } from './dto/auth-responses.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './jwt-payload';

/** Coût bcrypt : 2^12 itérations (~250 ms), bon compromis sécurité / temps. */
export const BCRYPT_ROUNDS = 12;

/** Même message que l'email soit inconnu ou le mot de passe faux. */
export const INVALID_CREDENTIALS = 'Email ou mot de passe incorrect.';

@Injectable()
export class AuthService {
  /**
   * Hash factice comparé quand l'email est inconnu : la réponse prend alors
   * autant de temps que pour un mauvais mot de passe, ce qui empêche de
   * deviner quels emails ont un compte en mesurant le temps de réponse.
   */
  private readonly dummyHash = bcrypt.hashSync('dummy-password', BCRYPT_ROUNDS);

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** US03 — création de compte. */
  async register({ email, password }: RegisterDto): Promise<UserResponseDto> {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await this.users.create(email, passwordHash);
    return toUserResponse(user);
  }

  /** US04 — connexion : renvoie un JWT si les identifiants sont corrects. */
  async login({ email, password }: LoginDto): Promise<LoginResponseDto> {
    const user = await this.users.findByEmailWithPassword(email);
    const passwordMatches = await bcrypt.compare(
      password,
      user?.passwordHash ?? this.dummyHash,
    );
    if (!user || !passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const payload: JwtPayload = { sub: user.id, email: user.email };
    return {
      accessToken: await this.jwt.signAsync(payload),
      // Les variables d'environnement sont toujours des chaînes : on convertit.
      expiresIn: Number(this.config.get('JWT_EXPIRES_IN', 3600)),
      user: toUserResponse(user),
    };
  }
}

export function toUserResponse(user: User): UserResponseDto {
  return { id: user.id, email: user.email, createdAt: user.createdAt };
}
