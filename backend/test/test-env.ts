import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Environnement des tests e2e : une base et un dossier d'envoi séparés,
 * pour ne jamais toucher aux données de développement.
 * @nestjs/config ne remplace pas une variable déjà définie : le .env
 * n'écrase donc pas ces valeurs.
 */
export const TEST_DB_NAME = 'datashare_test';
export const TEST_UPLOAD_DIR = join(tmpdir(), 'datashare-e2e-uploads');

export function applyTestEnv(): void {
  process.env.DB_NAME = TEST_DB_NAME;
  process.env.UPLOAD_DIR = TEST_UPLOAD_DIR;
}
