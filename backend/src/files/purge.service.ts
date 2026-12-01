import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThanOrEqual, Repository } from 'typeorm';
import { StorageService } from '../storage/storage.service';
import { StoredFile } from './file.entity';

/** Nombre de fichiers traités par lot (évite de charger toute la table). */
export const PURGE_BATCH_SIZE = 500;

/**
 * US10 — purge quotidienne : supprime les fichiers expirés (métadonnées
 * puis contenu sur le disque), comme une suppression manuelle (US06).
 */
@Injectable()
export class PurgeService {
  private readonly logger = new Logger(PurgeService.name);

  constructor(
    @InjectRepository(StoredFile)
    private readonly files: Repository<StoredFile>,
    private readonly storage: StorageService,
  ) {}

  /** Chaque nuit à 3 h (heure de Paris), heure creuse. */
  @Cron(CronExpression.EVERY_DAY_AT_3AM, {
    name: 'purge-expired-files',
    timeZone: 'Europe/Paris',
    waitForCompletion: true, // jamais deux purges en parallèle
  })
  async runScheduledPurge(): Promise<void> {
    const startedAt = Date.now();
    const purged = await this.purgeExpired();
    this.logger.log({
      message: 'Purge des fichiers expirés terminée',
      purged,
      durationMs: Date.now() - startedAt,
    });
  }

  /**
   * Supprime tous les fichiers expirés à l'instant `now`, par lots.
   * @returns le nombre de fichiers supprimés
   */
  async purgeExpired(now: Date = new Date()): Promise<number> {
    let purged = 0;
    for (;;) {
      const batch = await this.files.find({
        select: { id: true, storageKey: true },
        where: { expiresAt: LessThanOrEqual(now) },
        take: PURGE_BATCH_SIZE,
      });
      if (batch.length === 0) return purged;

      // La base d'abord : les liens cessent de fonctionner immédiatement.
      await this.files.delete({ id: In(batch.map((file) => file.id)) });
      for (const file of batch) {
        try {
          await this.storage.delete(file.storageKey);
        } catch (error) {
          this.logger.error(
            `Fichier ${file.id} purgé en base mais pas du disque (${file.storageKey})`,
            error instanceof Error ? error.stack : String(error),
          );
        }
      }
      purged += batch.length;
    }
  }
}
