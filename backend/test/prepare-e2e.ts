import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../src/database/database.config';
import globalSetup from './global-setup';
import { TEST_DB_NAME } from './test-env';

/**
 * Prépare la base des tests E2E navigateur (Cypress) : crée `datashare_test`
 * si besoin, applique les migrations et vide les tables.
 * Utilisé par `npm run start:e2e`.
 */
async function main(): Promise<void> {
  config({ path: ['../.env', '.env'], quiet: true });
  await globalSetup();

  const dataSource = new DataSource(
    buildDataSourceOptions({ ...process.env, DB_NAME: TEST_DB_NAME }),
  );
  await dataSource.initialize();
  await dataSource.runMigrations();
  await dataSource.query('TRUNCATE TABLE "users", "files" CASCADE');
  await dataSource.destroy();
  console.log(`Base « ${TEST_DB_NAME} » prête pour les tests E2E.`);
}

void main();
