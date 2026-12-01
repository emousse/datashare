import { INestApplication } from '@nestjs/common';
import { MULTER_MODULE_OPTIONS } from '@nestjs/platform-express/multer/files.constants';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { createUploadOptions } from '../src/files/upload.config';
import { StorageService } from '../src/storage/storage.service';

interface TestAppOptions {
  /** Remplace la limite de 1 Go de Multer (pour tester le 413 sans 1 Go). */
  maxFileSizeBytes?: number;
}

/**
 * Démarre l'application complète sur la base de test `datashare_test`
 * (voir test-env.ts), applique les migrations et vide les tables.
 */
export async function createTestApp({
  maxFileSizeBytes,
}: TestAppOptions = {}): Promise<INestApplication<App>> {
  const builder = Test.createTestingModule({ imports: [AppModule] });

  if (maxFileSizeBytes !== undefined) {
    builder.overrideProvider(MULTER_MODULE_OPTIONS).useFactory({
      inject: [StorageService],
      factory: (storage: StorageService) => {
        const options = createUploadOptions(storage);
        return {
          ...options,
          limits: { ...options.limits, fileSize: maxFileSizeBytes },
        };
      },
    });
  }

  const moduleRef = await builder.compile();
  // Journaux désactivés pendant les tests (une ligne par requête sinon).
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    logger: false,
  });
  configureApp(app);
  await app.init();

  const dataSource = app.get(DataSource);
  await dataSource.runMigrations();
  await dataSource.query('TRUNCATE TABLE "users", "files" CASCADE');

  return app;
}

/** Crée un compte, se connecte et renvoie le JWT. */
export async function registerAndLogin(
  app: INestApplication<App>,
  email = 'lisa@datashare.fr',
  password = 'motdepasse123',
): Promise<string> {
  await request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ email, password })
    .expect(201);
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  return (res.body as { accessToken: string }).accessToken;
}
