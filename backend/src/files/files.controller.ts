import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/jwt-payload';
import { FileSummaryDto, ListFilesQueryDto } from './dto/file-list.dto';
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
export const INVALID_FILE_ID_MESSAGE = 'Identifiant de fichier invalide.';

@ApiTags('Files')
@ApiBearerAuth()
@Controller('files')
@UseGuards(JwtAuthGuard)
export class FilesController {
  constructor(private readonly files: FilesService) {}

  /** Historique de mes fichiers (US05), du plus récent au plus ancien. */
  @Get()
  @ApiBadRequestResponse({ description: 'Filtre invalide' })
  @ApiUnauthorizedResponse({ description: 'JWT absent, invalide ou expiré' })
  list(
    @Query() { status }: ListFilesQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<FileSummaryDto[]> {
    return this.files.listForOwner(user.id, status);
  }

  /** Supprimer définitivement un de mes fichiers (US06). */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Fichier supprimé' })
  @ApiBadRequestResponse({ description: 'Identifiant invalide' })
  @ApiUnauthorizedResponse({ description: 'JWT absent, invalide ou expiré' })
  @ApiNotFoundResponse({
    description: 'Fichier inexistant ou appartenant à un autre utilisateur',
  })
  remove(
    @Param(
      'id',
      new ParseUUIDPipe({
        version: '4',
        exceptionFactory: () =>
          new BadRequestException(INVALID_FILE_ID_MESSAGE),
      }),
    )
    id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    return this.files.deleteOwned(id, user.id);
  }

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
