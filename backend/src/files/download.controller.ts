import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { DownloadInfoDto, DownloadRequestDto } from './dto/download.dto';
import { DownloadService } from './download.service';

/**
 * Tentatives de téléchargement autorisées par minute et par IP (20 par défaut).
 * Réglable (DOWNLOAD_THROTTLE_LIMIT) pour les tests de charge uniquement.
 */
const downloadLimitPerMinute = (): number =>
  Number(process.env.DOWNLOAD_THROTTLE_LIMIT ?? 20);

/**
 * En-tête Content-Disposition pour un nom de fichier quelconque (accents…) :
 * `filename` en ASCII pour les vieux navigateurs, `filename*` en UTF-8 (RFC 6266).
 */
export function contentDisposition(name: string): string {
  // Tout caractère hors ASCII imprimable, ou guillemet / antislash, devient « _ ».
  const asciiFallback = name.replace(/[^ -~]|["\\]/g, '_');
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/** US02 — routes publiques : le jeton du lien suffit, aucun compte requis. */
@ApiTags('Download')
@Controller('download')
export class DownloadController {
  constructor(private readonly downloads: DownloadService) {}

  /** Métadonnées d'un fichier avant téléchargement (US02). */
  @Get(':token')
  @ApiNotFoundResponse({ description: 'Lien inconnu' })
  @ApiGoneResponse({ description: 'Lien expiré' })
  getInfo(@Param('token') token: string): Promise<DownloadInfoDto> {
    return this.downloads.getInfo(token);
  }

  /**
   * Télécharger le fichier (US02). POST pour envoyer le mot de passe éventuel
   * dans le corps, et non dans l'URL (historique, journaux).
   */
  @Post(':token')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: downloadLimitPerMinute, ttl: 60_000 } })
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ description: 'Contenu du fichier' })
  @ApiUnauthorizedResponse({
    description: 'Mot de passe manquant ou incorrect',
  })
  @ApiNotFoundResponse({ description: 'Lien inconnu' })
  @ApiGoneResponse({ description: 'Lien expiré' })
  @ApiTooManyRequestsResponse({ description: 'Trop de tentatives' })
  async download(
    @Param('token') token: string,
    @Body() { password }: DownloadRequestDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { file, stream } = await this.downloads.open(token, password);

    // Le navigateur ne doit jamais « deviner » le type ni afficher le fichier
    // (ex. une page HTML piégée) : téléchargement forcé.
    response.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(stream, {
      type: file.mimeType,
      length: file.sizeBytes,
      disposition: contentDisposition(file.originalName),
    });
  }
}
