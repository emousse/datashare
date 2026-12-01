import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';

/** Accès au stockage des fichiers (disque local), partagé entre modules. */
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
