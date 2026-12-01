import { config } from 'dotenv';
import { Client } from 'pg';
import { TEST_DB_NAME } from './test-env';

/**
 * Exécuté une fois avant tous les tests e2e : crée la base de test
 * `datashare_test` si elle n'existe pas (même serveur PostgreSQL que le
 * développement, avec les identifiants du .env).
 */
export default async function globalSetup(): Promise<void> {
  config({ path: ['../.env', '.env'], quiet: true });

  const client = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: 'postgres',
  });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [TEST_DB_NAME],
    );
    if (!rowCount) {
      await client.query(`CREATE DATABASE "${TEST_DB_NAME}"`);
    }
  } finally {
    await client.end();
  }
}
