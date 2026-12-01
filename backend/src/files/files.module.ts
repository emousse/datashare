import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
import { StorageService } from '../storage/storage.service';
import { StoredFile } from './file.entity';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { UploadCleanupInterceptor } from './upload-cleanup.interceptor';
import { createUploadOptions } from './upload.config';

@Module({
  imports: [
    TypeOrmModule.forFeature([StoredFile]),
    AuthModule, // JwtAuthGuard
    StorageModule,
    // Configuration partagée par tous les FileInterceptor de ce module.
    MulterModule.registerAsync({
      imports: [StorageModule],
      inject: [StorageService],
      useFactory: createUploadOptions,
    }),
  ],
  controllers: [FilesController],
  providers: [FilesService, UploadCleanupInterceptor],
})
export class FilesModule {}
