import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StoredFile } from './file.entity';
import { StorageService } from './storage.service';

@Module({
  imports: [TypeOrmModule.forFeature([StoredFile])],
  providers: [StorageService],
  exports: [StorageService],
})
export class FilesModule {}
