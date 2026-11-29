import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizeEmail } from './register.dto';

export class LoginDto {
  /** @example "lisa@datashare.fr" */
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'L’email n’est pas valide.' })
  email: string;

  /** @example "motdepasse123" */
  @IsString()
  @IsNotEmpty({ message: 'Le mot de passe est requis.' })
  @MaxLength(72)
  password: string;
}
