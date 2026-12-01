import { ConfigService } from '@nestjs/config';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let root: string;
  let storage: StorageService;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'datashare-storage-'));
    storage = new StorageService(
      new ConfigService({ UPLOAD_DIR: join(root, 'uploads') }),
    );
    await storage.onModuleInit();
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('crée le dossier de stockage au démarrage', async () => {
    expect((await stat(storage.directory)).isDirectory()).toBe(true);
  });

  it('génère des clés UUID toutes différentes', () => {
    const keys = new Set(
      Array.from({ length: 100 }, () => storage.generateKey()),
    );
    expect(keys.size).toBe(100);
    for (const key of keys) {
      expect(storage.pathOf(key)).toBe(join(storage.directory, key));
    }
  });

  it.each([
    '../../etc/passwd',
    '..',
    'mon-fichier.pdf',
    '/tmp/x',
    '3f1c2b9e-8d4a-4c1e-9a7b-2f6e5d4c3b2a/../x',
  ])('refuse la clé « %s » (pas de sortie du dossier)', (key) => {
    expect(() => storage.pathOf(key)).toThrow('Clé de stockage invalide');
  });

  it('supprime un fichier stocké', async () => {
    const key = storage.generateKey();
    await writeFile(storage.pathOf(key), 'contenu');

    await storage.delete(key);

    expect(await readdir(storage.directory)).toEqual([]);
  });

  it('ne fait rien si le fichier est déjà supprimé', async () => {
    await expect(
      storage.delete(storage.generateKey()),
    ).resolves.toBeUndefined();
  });
});
