import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/** Jeton de téléchargement : secret, jamais écrit dans les journaux. */
const DOWNLOAD_TOKEN = /\/download\/[^/?]+/;

/** Une entrée de journal par requête HTTP (logs structurés, voir PERF.md). */
export interface RequestLogEntry {
  message: 'HTTP request';
  method: string;
  /** Route déclarée (`/api/download/:token`) : regroupe les métriques sans exposer de secret. */
  route: string;
  statusCode: number;
  durationMs: number;
  requestBytes: number;
  responseBytes: number;
  userId?: string;
}

/** Route à journaliser : le modèle Express si connu, sinon le chemin masqué. */
export function routeOf(request: Request): string {
  const template = (request.route as { path?: string } | undefined)?.path;
  if (template) return template;
  const path = request.originalUrl.split('?')[0];
  return path.replace(DOWNLOAD_TOKEN, '/download/:token');
}

const sizeOf = (value: unknown): number => Number(value ?? 0) || 0;

/**
 * Middleware Express : mesure chaque requête et écrit une entrée structurée
 * à la fin de la réponse (niveau warn pour les 4xx, error pour les 5xx).
 */
export function requestLogger(logger: Logger = new Logger('HTTP')) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const startedAt = process.hrtime.bigint();

    response.on('finish', () => {
      const entry: RequestLogEntry = {
        message: 'HTTP request',
        method: request.method,
        route: routeOf(request),
        statusCode: response.statusCode,
        durationMs:
          Math.round(Number(process.hrtime.bigint() - startedAt) / 10_000) /
          100,
        requestBytes: sizeOf(request.headers['content-length']),
        responseBytes: sizeOf(response.getHeader('content-length')),
        userId: (request as Request & { user?: { id: string } }).user?.id,
      };

      if (response.statusCode >= 500) logger.error(entry);
      else if (response.statusCode >= 400) logger.warn(entry);
      else logger.log(entry);
    });

    next();
  };
}
