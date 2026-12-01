import { INestApplication } from '@nestjs/common';
import { mkdir, readdir, rm } from 'node:fs/promises';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { TEST_UPLOAD_DIR } from './test-env';
import { createTestApp, registerAndLogin } from './utils';

// Nécessite PostgreSQL lancé (docker compose up -d db).
describe('Suppression — DELETE /api/files/:id (US06, e2e)', () => {
  let app: INestApplication<App>;
  let lisa: string;
  let marc: string;

  const upload = async (jwt: string) => {
    const res = await request(app.getHttpServer())
      .post('/api/files')
      .set('Authorization', `Bearer ${jwt}`)
      .attach('file', Buffer.from('à supprimer'), 'notes.txt')
      .expect(201);
    return res.body as { id: string; token: string };
  };

  const remove = (jwt: string, id: string) =>
    request(app.getHttpServer())
      .delete(`/api/files/${id}`)
      .set('Authorization', `Bearer ${jwt}`);

  const rowCount = async (id: string) =>
    Number(
      (
        await app
          .get(DataSource)
          .query<{ count: string }[]>(
            'SELECT count(*) FROM files WHERE id = $1',
            [id],
          )
      )[0].count,
    );

  beforeAll(async () => {
    await rm(TEST_UPLOAD_DIR, { recursive: true, force: true });
    await mkdir(TEST_UPLOAD_DIR, { recursive: true });
    app = await createTestApp();
    lisa = await registerAndLogin(app, 'lisa@datashare.fr');
    marc = await registerAndLogin(app, 'marc@datashare.fr');
  });

  afterAll(async () => {
    await app.close();
  });

  it('supprime le fichier en base et sur le disque (204), le lien ne marche plus', async () => {
    const { id, token } = await upload(lisa);
    const before = (await readdir(TEST_UPLOAD_DIR)).length;

    await remove(lisa, id).expect(204);

    expect(await rowCount(id)).toBe(0);
    expect((await readdir(TEST_UPLOAD_DIR)).length).toBe(before - 1);
    await request(app.getHttpServer())
      .get(`/api/download/${token}`)
      .expect(404);
  });

  it('est irréversible : une seconde suppression répond 404', async () => {
    const { id } = await upload(lisa);
    await remove(lisa, id).expect(204);
    await remove(lisa, id).expect(404);
  });

  it('refuse de supprimer le fichier d’un autre utilisateur (404) et n’y touche pas', async () => {
    const { id } = await upload(lisa);
    const before = (await readdir(TEST_UPLOAD_DIR)).length;

    const res = await remove(marc, id).expect(404);

    expect(res.body.message).toBe('Fichier introuvable.');
    expect(await rowCount(id)).toBe(1);
    expect((await readdir(TEST_UPLOAD_DIR)).length).toBe(before);
  });

  it('refuse un identifiant invalide (400) et un accès sans JWT (401)', async () => {
    const res = await remove(lisa, 'pas-un-uuid').expect(400);
    expect(res.body.message).toBe('Identifiant de fichier invalide.');

    const { id } = await upload(lisa);
    await request(app.getHttpServer()).delete(`/api/files/${id}`).expect(401);
    expect(await rowCount(id)).toBe(1);
  });

  it('retire le fichier de l’historique', async () => {
    const { id } = await upload(lisa);
    await remove(lisa, id).expect(204);

    const res = await request(app.getHttpServer())
      .get('/api/files?status=all')
      .set('Authorization', `Bearer ${lisa}`)
      .expect(200);
    expect((res.body as { id: string }[]).map((file) => file.id)).not.toContain(
      id,
    );
  });
});
