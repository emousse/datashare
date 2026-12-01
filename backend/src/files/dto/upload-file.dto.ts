import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  DEFAULT_EXPIRATION_DAYS,
  FILE_PASSWORD_MIN_LENGTH,
  MAX_EXPIRATION_DAYS,
  MIN_EXPIRATION_DAYS,
} from '../files.constants';

/**
 * Un formulaire multipart envoie `""` pour un champ laissé vide :
 * on le considère comme absent pour que @IsOptional s'applique.
 */
const emptyToUndefined = ({ value }: { value: unknown }): unknown =>
  value === '' || value === null ? undefined : value;

/**
 * Champs texte accompagnant le fichier envoyé (US01).
 * En multipart tout arrive en chaîne : `"3"` est converti en `3`.
 */
export class UploadFileDto {
  /**
   * Durée de validité du lien, en jours (1 à 7).
   * @example 7
   */
  // Champ vide → valeur par défaut (renvoyer `undefined` écraserait le 7).
  @Transform(({ value }: { value: unknown }) =>
    emptyToUndefined({ value }) === undefined
      ? DEFAULT_EXPIRATION_DAYS
      : Number(value),
  )
  @IsOptional()
  @IsInt({
    message: 'La durée d’expiration doit être un nombre entier de jours.',
  })
  @Min(MIN_EXPIRATION_DAYS, {
    message: `La durée d’expiration doit être d’au moins ${MIN_EXPIRATION_DAYS} jour.`,
  })
  @Max(MAX_EXPIRATION_DAYS, {
    message: `La durée d’expiration ne peut pas dépasser ${MAX_EXPIRATION_DAYS} jours.`,
  })
  expiresInDays: number = DEFAULT_EXPIRATION_DAYS;

  /**
   * Mot de passe facultatif pour protéger le téléchargement (6 caractères minimum).
   * @example "secret123"
   */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MinLength(FILE_PASSWORD_MIN_LENGTH, {
    message: `Le mot de passe doit contenir au moins ${FILE_PASSWORD_MIN_LENGTH} caractères.`,
  })
  @MaxLength(72, {
    message: 'Le mot de passe ne doit pas dépasser 72 caractères.',
  })
  password?: string;
}
