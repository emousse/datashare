import { INestApplication } from '@nestjs/common';
import { mkdir, rm } from 'node:fs/promises';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { TEST_UPLOAD_DIR } from './test-env';
import { createTestApp, registerAndLogin } from './utils';

interface Summary {
  id: string;
  originalName: string;
  status: 'active' | 'expired';
  passwordProtected: boolean;
  downloadUrl: string;
}

// Nécessite PostgreSQL lancé (docker compose up -d db).
describe('Historique — GET /api/files (US05, e2e)', () => {
  let app: INestApplication<App>;
  let lisa: string;
  let marc: string;

  const upload = async (
    jwt: string,
    name: string,
    fields: Record<string, string> = {},
  ) => {
    let req = request(app.getHttpServer())
      .post('/api/files')
      .set('Authorization', `Bearer ${jwt}`)
      .attach('file', Buffer.from(`contenu de ${name}`), name);
    for (const [key, value] of Object.entries(fields))
      req = req.field(key, value);
    return ((await req.expect(201)).body as { id: string }).id;
  };

  const history = async (jwt: string, query = '') =>
    (
      await request(app.getHttpServer())
        .get(`/api/files${query}`)
        .set('Authorization', `Bearer ${jwt}`)
        .expect(200)
    ).body as Summary[];

  beforeAll(async () => {
    await rm(TEST_UPLOAD_DIR, { recursive: true, force: true });
    await mkdir(TEST_UPLOAD_DIR, { recursive: true });
    app = await createTestApp();
    lisa = await registerAndLogin(app, 'lisa@datashare.fr');
    marc = await registerAndLogin(app, 'marc@datashare.fr');

    await upload(lisa, 'ancien.txt');
    const expiredId = await upload(lisa, 'expire.txt');
    await upload(lisa, 'secret.pdf', { password: 'secret' });
    await upload(marc, 'marc.txt');

    // « Vieillit » un fichier de Lisa (la contrainte CHECK impose expires_at > uploaded_at).
    await app.get(DataSource).query(
      `UPDATE files SET uploaded_at = now() - interval '3 days',
                        expires_at  = now() - interval '1 day' WHERE id = $1`,
      [expiredId],
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('ne montre que les fichiers actifs par défaut, du plus récent au plus ancien', async () => {
    const files = await history(lisa);
    expect(files.map((file) => file.originalName)).toEqual([
      'secret.pdf',
      'ancien.txt',
    ]);
  });

  it('montre tous les fichiers avec ?status=all', async () => {
    const files = await history(lisa, '?status=all');
    expect(files.map((file) => [file.originalName, file.status])).toEqual([
      ['secret.pdf', 'active'],
      ['ancien.txt', 'active'],
      ['expire.txt', 'expired'],
    ]);
  });

  it('ne montre que les fichiers expirés avec ?status=expired', async () => {
    const files = await history(lisa, '?status=expired');
    expect(files.map((file) => file.originalName)).toEqual(['expire.txt']);
  });

  it('ne montre jamais les fichiers d’un autre utilisateur', async () => {
    expect(
      (await history(marc, '?status=all')).map((f) => f.originalName),
    ).toEqual(['marc.txt']);
    expect(
      (await history(lisa, '?status=all')).map((f) => f.originalName),
    ).not.toContain('marc.txt');
  });

  it('indique la protection et le lien, sans données sensibles', async () => {
    const [secret] = await history(lisa);
    expect(secret).toMatchObject({
      originalName: 'secret.pdf',
      passwordProtected: true,
      downloadUrl: expect.stringMatching(
        /^http:\/\/localhost:5173\/download\/[\w-]{43}$/,
      ),
    });
    for (const sensitive of ['passwordHash', 'storageKey', 'ownerId']) {
      expect(secret).not.toHaveProperty(sensitive);
    }
  });

  it('refuse un filtre inconnu (400) et un accès sans JWT (401)', async () => {
    await request(app.getHttpServer())
      .get('/api/files?status=oups')
      .set('Authorization', `Bearer ${lisa}`)
      .expect(400);
    await request(app.getHttpServer()).get('/api/files').expect(401);
  });
});
