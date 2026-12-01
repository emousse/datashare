import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { buildDataSourceOptions } from './database/database.config';
import { FilesModule } from './files/files.module';
import { HealthModule } from './health/health.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    // Lit le fichier .env à la racine du dépôt (puis celui du back-end s'il existe)
    // et copie ses valeurs dans process.env.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../.env', '.env'],
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => buildDataSourceOptions(process.env),
    }),
    // Tâches planifiées (purge quotidienne des fichiers expirés, US10).
    ScheduleModule.forRoot(),
    HealthModule,
    UsersModule,
    AuthModule,
    FilesModule,
  ],
})
export class AppModule {}
