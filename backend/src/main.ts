import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  // Logs structurés (JSON, une ligne par événement) : exploitables par un outil
  // de supervision. LOG_FORMAT=pretty pour un affichage lisible en développement.
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({
      json: process.env.LOG_FORMAT !== 'pretty',
      colors: process.env.LOG_FORMAT === 'pretty',
    }),
  });
  configureApp(app);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('DataShare API')
    .setDescription('API de transfert de fichiers par lien temporaire')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup(
    'api/docs',
    app,
    SwaggerModule.createDocument(app, swaggerConfig),
  );

  app.enableShutdownHooks();
  await app.listen(app.get(ConfigService).get<number>('PORT', 3000));
}
void bootstrap();
