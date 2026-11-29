import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './database.config';

// Utilisé uniquement par la CLI TypeORM (npm run migration:*).
// Lit le .env à la racine du dépôt, puis celui du back-end s'il existe.
config({ path: ['../.env', '.env'], quiet: true });

export default new DataSource(buildDataSourceOptions(process.env));
