import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { createTestApp } from './utils';

// Nécessite la base PostgreSQL lancée (docker compose up -d db).
describe('Authentification (e2e)', () => {
  let app: INestApplication<App>;
  const credentials = { email: 'lisa@datashare.fr', password: 'motdepasse123' };

  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = '1000';
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/auth/register (US03)', () => {
    it('crée un compte (201) sans renvoyer le mot de passe', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ ...credentials, email: '  Lisa@DataShare.fr ' })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        email: 'lisa@datashare.fr', // normalisé
        createdAt: expect.any(String),
      });
    });

    it('stocke un hash bcrypt en base, pas le mot de passe', async () => {
      const [row] = await app
        .get(DataSource)
        .query<{ password_hash: string }[]>(
          'SELECT password_hash FROM users WHERE email = $1',
          [credentials.email],
        );
      expect(row.password_hash).toMatch(/^\$2b\$12\$/);
      expect(row.password_hash).not.toContain(credentials.password);
    });

    it('refuse un email déjà utilisé, quelle que soit la casse (409)', () => {
      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ ...credentials, email: 'LISA@datashare.fr' })
        .expect(409)
        .expect((res) => {
          expect(res.body.message).toBe('Cet email est déjà utilisé.');
        });
    });

    it.each([
      ['email invalide', { email: 'pas-un-email', password: 'motdepasse123' }],
      ['mot de passe trop court', { email: 'a@b.fr', password: 'court' }],
      ['champ manquant', { email: 'a@b.fr' }],
      ['champ inconnu', { ...credentials, isAdmin: true }],
    ])('refuse les données invalides : %s (400)', (_cas, body) => {
      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send(body)
        .expect(400);
    });
  });

  describe('POST /api/auth/login (US04)', () => {
    it('renvoie un JWT pour des identifiants corrects (200)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send(credentials)
        .expect(200);

      expect(res.body).toMatchObject({
        accessToken: expect.stringMatching(/^[\w-]+\.[\w-]+\.[\w-]+$/),
        expiresIn: 3600,
        user: { email: credentials.email },
      });
    });

    it.each([
      ['mauvais mot de passe', { ...credentials, password: 'mauvais-mdp' }],
      ['email inconnu', { ...credentials, email: 'inconnu@datashare.fr' }],
    ])('refuse avec un message identique : %s (401)', (_cas, body) => {
      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send(body)
        .expect(401)
        .expect((res) => {
          expect(res.body.message).toBe('Email ou mot de passe incorrect.');
        });
    });
  });

  describe('GET /api/auth/me', () => {
    it("renvoie l'utilisateur connecté avec un JWT valide (200)", async () => {
      const login = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send(credentials);

      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toMatchObject({ email: credentials.email });
          expect(res.body).not.toHaveProperty('passwordHash');
        });
    });

    it('refuse une requête sans JWT (401)', () => {
      return request(app.getHttpServer()).get('/api/auth/me').expect(401);
    });

    it('refuse un JWT falsifié (401)', () => {
      return request(app.getHttpServer())
        .get('/api/auth/me')
        .set(
          'Authorization',
          'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.faux',
        )
        .expect(401);
    });
  });
});

describe('Limitation des tentatives (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.AUTH_THROTTLE_LIMIT = '3';
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('bloque la connexion après trop de tentatives (429)', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'x@datashare.fr', password: 'mauvais-mdp' });

    for (let i = 0; i < 3; i++) {
      await attempt().expect(401);
    }
    await attempt()
      .expect(429)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Trop de tentatives, réessayez dans une minute.',
        );
      });
  });
});
