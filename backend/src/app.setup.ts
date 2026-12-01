import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { requestLogger } from './common/request-logger';

/**
 * Réglages communs à l'application et aux tests e2e,
 * pour que les tests vérifient exactement le comportement de production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);

  // Une entrée de journal structurée par requête (route, code, durée, tailles).
  app.use(requestLogger());

  // Toutes les routes de l'API commencent par /api (contrat OpenAPI).
  app.setGlobalPrefix('api');

  // Validation des DTO : rejette les champs inconnus et convertit les types.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // En développement le front passe par le proxy Vite ; CORS ne sert que si
  // le front est servi depuis une autre origine (ex. build Docker).
  app.enableCors({ origin: config.get<string>('FRONTEND_URL') });
}
