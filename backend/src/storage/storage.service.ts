import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { access, mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

/** Une clé de stockage est toujours un UUID v4 généré par le serveur. */
const STORAGE_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * Seul point d'accès au système de fichiers.
 *
 * Les fichiers sont rangés à plat dans UPLOAD_DIR sous une clé UUID ; le nom
 * d'origine n'est jamais utilisé sur le disque (évite les collisions et les
 * chemins malveillants comme `../../etc/passwd`). Remplacer ce service par une
 * implémentation S3 ne toucherait pas au reste de l'application.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  readonly directory: string;

  constructor(config: ConfigService) {
    this.directory = resolve(config.get<string>('UPLOAD_DIR', 'uploads'));
  }

  /** Crée le dossier de stockage au démarrage s'il n'existe pas. */
  async onModuleInit(): Promise<void> {
    await mkdir(this.directory, { recursive: true });
  }

  /** Nouvelle clé de stockage, imprévisible et sans lien avec le nom d'origine. */
  generateKey(): string {
    return randomUUID();
  }

  /**
   * Chemin absolu d'un fichier stocké.
   * @throws Error si la clé n'est pas un UUID (protection contre `../`).
   */
  pathOf(key: string): string {
    if (!STORAGE_KEY_PATTERN.test(key)) {
      throw new Error(`Clé de stockage invalide : ${key}`);
    }
    return join(this.directory, key);
  }

  /** Vrai si le fichier est présent sur le disque. */
  async exists(key: string): Promise<boolean> {
    try {
      await access(this.pathOf(key));
      return true;
    } catch {
      return false;
    }
  }

  /** Lecture en flux (le fichier n'est jamais chargé entier en mémoire). */
  openReadStream(key: string): ReadStream {
    return createReadStream(this.pathOf(key));
  }

  /** Supprime un fichier ; ne fait rien s'il n'existe déjà plus. */
  async delete(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true });
  }
}
