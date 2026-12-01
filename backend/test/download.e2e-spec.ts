import { INestApplication } from '@nestjs/common';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { TEST_UPLOAD_DIR } from './test-env';
import { createTestApp, registerAndLogin } from './utils';

const content = Buffer.from('Contenu du rapport DataShare');

/** Lit le corps binaire d'une réponse supertest. */
const binary = (
  res: request.Response,
  callback: (err: Error | null, body: Buffer) => void,
) => {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
};

// Nécessite PostgreSQL lancé (docker compose up -d db).
describe('Téléchargement via lien — /api/download/:token (US02, e2e)', () => {
  let app: INestApplication<App>;
  let jwt: string;

  /** Envoie un fichier (US01) et renvoie son jeton de téléchargement. */
  const uploadFile = async (fields: Record<string, string> = {}) => {
    let req = request(app.getHttpServer())
      .post('/api/files')
      .set('Authorization', `Bearer ${jwt}`)
      .attach('file', content, 'rapport-été.pdf');
    for (const [name, value] of Object.entries(fields)) {
      req = req.field(name, value);
    }
    const res = await req.expect(201);
    return res.body as { token: string; id: string };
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

  it('affiche les métadonnées sans être connecté', async () => {
    const { token } = await uploadFile({ expiresInDays: '3' });

    const res = await request(app.getHttpServer())
      .get(`/api/download/${token}`)
      .expect(200);

    expect(res.body).toEqual({
      originalName: 'rapport-été.pdf',
      mimeType: 'application/pdf',
      sizeBytes: content.length,
      expiresAt: expect.any(String),
      passwordProtected: false,
    });
  });

  it('télécharge le contenu exact, en pièce jointe, sans être connecté', async () => {
    const { token } = await uploadFile();

    const res = await request(app.getHttpServer())
      .post(`/api/download/${token}`)
      .buffer(true)
      .parse(binary)
      .expect(200)
      .expect('Content-Type', 'application/pdf')
      .expect('Content-Length', String(content.length))
      .expect('X-Content-Type-Options', 'nosniff');

    expect(res.headers['content-disposition']).toContain(
      "filename*=UTF-8''rapport-%C3%A9t%C3%A9.pdf",
    );
    expect(res.body).toEqual(content);
  });

  describe('fichier protégé par mot de passe', () => {
    let token: string;

    beforeAll(async () => {
      ({ token } = await uploadFile({ password: 'secret' }));
    });

    it('signale la protection dans les métadonnées', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/download/${token}`)
        .expect(200);
      expect(res.body.passwordProtected).toBe(true);
    });

    it.each([
      ['sans mot de passe', {}, 'Ce fichier est protégé par un mot de passe.'],
      ['mauvais mot de passe', { password: 'faux' }, 'Mot de passe incorrect.'],
    ])('refuse %s (401)', async (_cas, body, message) => {
      const res = await request(app.getHttpServer())
        .post(`/api/download/${token}`)
        .send(body)
        .expect(401);
      expect(res.body.message).toBe(message);
    });

    it('télécharge avec le bon mot de passe', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/download/${token}`)
        .send({ password: 'secret' })
        .buffer(true)
        .parse(binary)
        .expect(200);
      expect(res.body).toEqual(content);
    });
  });

  it.each(['inconnu', 'q8Jz3nV0cXf2LkP9wR4tY7uI1oA6sD5gH3jK0lZ8xC2'])(
    'répond 404 pour un lien inconnu (%s)',
    async (token) => {
      await request(app.getHttpServer())
        .get(`/api/download/${token}`)
        .expect(404);
      await request(app.getHttpServer())
        .post(`/api/download/${token}`)
        .expect(404);
    },
  );

  it('répond 410 pour un lien expiré', async () => {
    const { token, id } = await uploadFile();
    // On « vieillit » le fichier (la contrainte CHECK impose expires_at > uploaded_at).
    await app.get(DataSource).query(
      `UPDATE files SET uploaded_at = now() - interval '2 days',
                          expires_at  = now() - interval '1 day' WHERE id = $1`,
      [id],
    );

    const res = await request(app.getHttpServer())
      .get(`/api/download/${token}`)
      .expect(410);
    expect(res.body.message).toBe(
      "Ce fichier n'est plus disponible en téléchargement car il a expiré.",
    );
    await request(app.getHttpServer())
      .post(`/api/download/${token}`)
      .expect(410);
  });

  it('répond 404 si le fichier a disparu du disque', async () => {
    const { token, id } = await uploadFile();
    const [{ storage_key }] = await app
      .get(DataSource)
      .query<{ storage_key: string }[]>(
        'SELECT storage_key FROM files WHERE id = $1',
        [id],
      );
    await rm(join(TEST_UPLOAD_DIR, storage_key));

    await request(app.getHttpServer())
      .post(`/api/download/${token}`)
      .expect(404);
  });

  it('limite le nombre de tentatives de téléchargement (429)', async () => {
    const attempt = () =>
      request(app.getHttpServer()).post('/api/download/inconnu');
    // Les requêtes précédentes de ce fichier comptent aussi : on va jusqu'à la limite.
    let status = 404;
    for (let i = 0; i < 25 && status !== 429; i++) {
      status = (await attempt()).status;
    }
    expect(status).toBe(429);
  });
});
