import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/jwt-payload';
import { UploadFileDto } from './dto/upload-file.dto';
import { UploadResponseDto } from './dto/upload-response.dto';
import {
  DEFAULT_EXPIRATION_DAYS,
  FILE_PASSWORD_MIN_LENGTH,
  MAX_EXPIRATION_DAYS,
  MIN_EXPIRATION_DAYS,
} from './files.constants';
import { FilesService } from './files.service';
import { UploadErrorsInterceptor } from './upload-errors.interceptor';

export const NO_FILE_MESSAGE = 'Aucun fichier envoyé.';

@ApiTags('Files')
@ApiBearerAuth()
@Controller('files')
@UseGuards(JwtAuthGuard)
export class FilesController {
  constructor(private readonly files: FilesService) {}

  /** Téléverser un fichier (US01) et obtenir son lien de téléchargement. */
  @Post()
  // L'ordre compte : UploadErrorsInterceptor enveloppe FileInterceptor
  // pour traduire ses erreurs.
  @UseInterceptors(UploadErrorsInterceptor, FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: '1 Go maximum, exécutables refusés',
        },
        expiresInDays: {
          type: 'integer',
          minimum: MIN_EXPIRATION_DAYS,
          maximum: MAX_EXPIRATION_DAYS,
          default: DEFAULT_EXPIRATION_DAYS,
        },
        password: {
          type: 'string',
          format: 'password',
          minLength: FILE_PASSWORD_MIN_LENGTH,
          description: 'Facultatif : protège le téléchargement',
        },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'Champs invalides ou fichier vide' })
  @ApiUnauthorizedResponse({ description: 'JWT absent, invalide ou expiré' })
  @ApiPayloadTooLargeResponse({ description: 'Fichier de plus de 1 Go' })
  @ApiUnsupportedMediaTypeResponse({ description: 'Type de fichier interdit' })
  upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: UploadFileDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<UploadResponseDto> {
    if (!file) {
      throw new BadRequestException(NO_FILE_MESSAGE);
    }
    return this.files.upload(file, dto, user.id);
  }
}
