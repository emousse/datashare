import type { DataSourceOptions } from 'typeorm';
import { StoredFile } from '../files/file.entity';
import { User } from '../users/user.entity';
import { migrations } from './migrations';

type Env = Record<string, string | undefined>;

function required(env: Env, name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Variable d'environnement manquante : ${name}`);
  }
  return value;
}

/**
 * Configuration PostgreSQL partagée par l'application (AppModule)
 * et par la CLI TypeORM (data-source.ts) qui génère et exécute les migrations.
 *
 * Les entités et migrations sont listées explicitement (pas de motif de chemin).
 */
export function buildDataSourceOptions(env: Env): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: required(env, 'DB_USER'),
    password: required(env, 'DB_PASSWORD'),
    database: required(env, 'DB_NAME'),
    entities: [User, StoredFile],
    migrations,
    // UUID générés par gen_random_uuid(), intégré à PostgreSQL ≥ 13 (aucune extension).
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    // Le schéma n'est jamais modifié automatiquement : seulement par migrations.
    synchronize: false,
  };
}
