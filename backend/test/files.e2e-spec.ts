import { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { TEST_UPLOAD_DIR } from './test-env';
import { createTestApp, registerAndLogin } from './utils';

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const content = Buffer.from('Bonjour DataShare');

interface FileRow {
  owner_id: string;
  original_name: string;
  mime_type: string;
  size_bytes: string;
  storage_key: string;
  download_token: string;
  password_hash: string | null;
  uploaded_at: Date;
  expires_at: Date;
}

/** Nombre de fichiers présents dans le dossier d'envoi des tests. */
const storedFiles = () => readdir(TEST_UPLOAD_DIR);

// Nécessite PostgreSQL lancé (docker compose up -d db).
describe('Envoi de fichiers — POST /api/files (US01, e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

  const upload = () =>
    request(app.getHttpServer())
      .post('/api/files')
      .set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    await rm(TEST_UPLOAD_DIR, { recursive: true, force: true });
    await mkdir(TEST_UPLOAD_DIR, { recursive: true });
    app = await createTestApp();
    token = await registerAndLogin(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('enregistre le fichier sur le disque et ses métadonnées en base (201)', async () => {
    const res = await upload()
      .attach('file', content, 'rapport-été.txt')
      .field('expiresInDays', '3')
      .field('password', 'secret')
      .expect(201);

    expect(res.body).toEqual({
      id: expect.any(String),
      token: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      downloadUrl: `http://localhost:5173/download/${res.body.token}`,
      expiresAt: expect.any(String),
    });

    const [row] = await app
      .get(DataSource)
      .query<FileRow[]>('SELECT * FROM files WHERE id = $1', [res.body.id]);
    expect(row).toMatchObject({
      original_name: 'rapport-été.txt', // accents conservés (UTF-8)
      mime_type: 'text/plain',
      size_bytes: String(content.length),
      download_token: res.body.token,
    });
    expect(row.expires_at.getTime() - row.uploaded_at.getTime()).toBe(
      3 * DAY_IN_MS,
    );
    await expect(bcrypt.compare('secret', row.password_hash!)).resolves.toBe(
      true,
    );

    // Le contenu est sur le disque, sous la clé UUID (pas le nom d'origine).
    expect(await storedFiles()).toEqual([row.storage_key]);
    expect(await readFile(join(TEST_UPLOAD_DIR, row.storage_key))).toEqual(
      content,
    );
  });

  it('applique 7 jours et aucun mot de passe par défaut', async () => {
    const res = await upload().attach('file', content, 'notes.txt').expect(201);

    const [row] = await app
      .get(DataSource)
      .query<FileRow[]>('SELECT * FROM files WHERE id = $1', [res.body.id]);
    expect(row.expires_at.getTime() - row.uploaded_at.getTime()).toBe(
      7 * DAY_IN_MS,
    );
    expect(row.password_hash).toBeNull();
  });

  describe('refus sans laisser de fichier sur le disque', () => {
    let before: string[];

    beforeEach(async () => {
      before = await storedFiles();
    });

    afterEach(async () => {
      expect(await storedFiles()).toEqual(before);
    });

    it('sans JWT (401)', () => {
      return request(app.getHttpServer())
        .post('/api/files')
        .attach('file', content, 'notes.txt')
        .expect(401);
    });

    it('type de fichier interdit (415)', () => {
      return upload()
        .attach('file', content, 'installeur.EXE')
        .expect(415)
        .expect((res) => {
          expect(res.body.message).toBe(
            "Ce type de fichier n'est pas autorisé.",
          );
        });
    });

    it.each([
      ['durée de 8 jours', { expiresInDays: '8' }],
      ['durée non numérique', { expiresInDays: 'demain' }],
      ['mot de passe trop court', { password: '12345' }],
      ['champ inconnu', { ownerId: 'quelqu-un-d-autre' }],
    ])('champ invalide : %s (400)', async (_cas, fields) => {
      let req = upload().attach('file', content, 'notes.txt');
      for (const [name, value] of Object.entries(fields)) {
        req = req.field(name, value);
      }
      await req.expect(400);
    });

    it('aucun fichier envoyé (400)', () => {
      return upload()
        .field('expiresInDays', '3')
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toBe('Aucun fichier envoyé.');
        });
    });

    it('fichier vide (400)', () => {
      return upload()
        .attach('file', Buffer.alloc(0), 'vide.txt')
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toBe('Le fichier est vide.');
        });
    });
  });
});

describe('Envoi de fichiers — taille maximale (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

  beforeAll(async () => {
    // Même configuration, mais limite abaissée à 10 octets pour le test.
    app = await createTestApp({ maxFileSizeBytes: 10 });
    token = await registerAndLogin(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('refuse un fichier trop gros (413) sans rien garder sur le disque', async () => {
    const before = await storedFiles();

    await request(app.getHttpServer())
      .post('/api/files')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.alloc(11, 'x'), 'gros.bin')
      .expect(413)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Le fichier dépasse la taille maximale de 1 Go.',
        );
      });

    expect(await storedFiles()).toEqual(before);
  });
});
