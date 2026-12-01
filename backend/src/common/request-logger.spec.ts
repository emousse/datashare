import { Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { EventEmitter } from 'node:events';
import { requestLogger, routeOf } from './request-logger';

function fakeExchange(
  request: Partial<Request>,
  statusCode: number,
  responseHeaders: Record<string, string> = {},
) {
  const response = Object.assign(new EventEmitter(), {
    statusCode,
    getHeader: (name: string) => responseHeaders[name],
  }) as unknown as Response;
  return {
    request: {
      method: 'GET',
      headers: {},
      originalUrl: '/',
      ...request,
    } as Request,
    response,
  };
}

describe('requestLogger', () => {
  const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const middleware = requestLogger(logger as unknown as Logger);

  beforeEach(() => jest.clearAllMocks());

  it('écrit une entrée structurée à la fin de la réponse', () => {
    const { request, response } = fakeExchange(
      {
        method: 'POST',
        originalUrl: '/api/files',
        route: { path: '/api/files' },
        headers: { 'content-length': '2048' },
        user: { id: 'u1' },
      } as Partial<Request>,
      201,
      { 'content-length': '180' },
    );
    const next = jest.fn();

    middleware(request, response, next);
    expect(next).toHaveBeenCalled();
    expect(logger.log).not.toHaveBeenCalled(); // pas avant la fin

    response.emit('finish');

    expect(logger.log).toHaveBeenCalledWith({
      message: 'HTTP request',
      method: 'POST',
      route: '/api/files',
      statusCode: 201,
      durationMs: expect.any(Number),
      requestBytes: 2048,
      responseBytes: 180,
      userId: 'u1',
    });
  });

  it.each([
    [404, 'warn'],
    [500, 'error'],
  ] as const)('journalise un code %i au niveau %s', (status, level) => {
    const { request, response } = fakeExchange({}, status);
    middleware(request, response, jest.fn());
    response.emit('finish');
    expect(logger[level]).toHaveBeenCalledTimes(1);
  });
});

describe('routeOf', () => {
  it('utilise le modèle de route déclaré', () => {
    expect(
      routeOf({
        route: { path: '/api/download/:token' },
        originalUrl: '/api/download/secret',
      } as unknown as Request),
    ).toBe('/api/download/:token');
  });

  it('masque le jeton de téléchargement quand la route est inconnue', () => {
    expect(
      routeOf({
        originalUrl:
          '/api/download/q8Jz3nV0cXf2LkP9wR4tY7uI1oA6sD5gH3jK0lZ8xC2?x=1',
      } as Request),
    ).toBe('/api/download/:token');
  });
});
