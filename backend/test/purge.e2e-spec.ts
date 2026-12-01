import { INestApplication } from '@nestjs/common';
import { mkdir, readdir, rm } from 'node:fs/promises';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { PurgeService } from '../src/files/purge.service';
import { TEST_UPLOAD_DIR } from './test-env';
import { createTestApp, registerAndLogin } from './utils';

// Nécessite PostgreSQL lancé (docker compose up -d db).
describe('Purge des fichiers expirés (US10, e2e)', () => {
  let app: INestApplication<App>;
  let jwt: string;

  const upload = async (name: string) => {
    const res = await request(app.getHttpServer())
      .post('/api/files')
      .set('Authorization', `Bearer ${jwt}`)
      .attach('file', Buffer.from(name), name)
      .expect(201);
    return res.body as { id: string; token: string };
  };

  beforeAll(async () => {
    await rm(TEST_UPLOAD_DIR, { recursive: true, force: true });
    await mkdir(TEST_UPLOAD_DIR, { recursive: true });
    app = await createTestApp();
    jwt = await registerAndLogin(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('supprime les fichiers expirés (base et disque) et garde les autres', async () => {
    const expired = await upload('expire.txt');
    const active = await upload('actif.txt');
    await app.get(DataSource).query(
      `UPDATE files SET uploaded_at = now() - interval '8 days',
                        expires_at  = now() - interval '1 day' WHERE id = $1`,
      [expired.id],
    );

    const purged = await app.get(PurgeService).purgeExpired();

    expect(purged).toBe(1);
    const rows = await app
      .get(DataSource)
      .query<{ id: string; storage_key: string }[]>(
        'SELECT id, storage_key FROM files',
      );
    expect(rows.map((row) => row.id)).toEqual([active.id]);
    expect(await readdir(TEST_UPLOAD_DIR)).toEqual([rows[0].storage_key]);

    await request(app.getHttpServer())
      .get(`/api/download/${expired.token}`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/download/${active.token}`)
      .expect(200);
  });
});
