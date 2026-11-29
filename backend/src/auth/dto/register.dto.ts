import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** Supprime les espaces autour et passe en minuscules. */
export const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  /** @example "lisa@datashare.fr" */
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'L’email n’est pas valide.' })
  @MaxLength(255)
  email: string;

  /**
   * 8 caractères minimum (72 maximum : limite de bcrypt).
   * @example "motdepasse123"
   */
  @IsString()
  @MinLength(8, {
    message: 'Le mot de passe doit contenir au moins 8 caractères.',
  })
  @MaxLength(72, {
    message: 'Le mot de passe ne doit pas dépasser 72 caractères.',
  })
  password: string;
}
