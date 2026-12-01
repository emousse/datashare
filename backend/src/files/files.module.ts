import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StorageModule } from '../storage/storage.module';
import { StorageService } from '../storage/storage.service';
import { StoredFile } from './file.entity';
import { FilesService } from './files.service';
import { createUploadOptions } from './upload.config';

@Module({
  imports: [
    TypeOrmModule.forFeature([StoredFile]),
    StorageModule,
    // Configuration partagée par tous les FileInterceptor de ce module.
    MulterModule.registerAsync({
      imports: [StorageModule],
      inject: [StorageService],
      useFactory: createUploadOptions,
    }),
  ],
  providers: [FilesService],
})
export class FilesModule {}
