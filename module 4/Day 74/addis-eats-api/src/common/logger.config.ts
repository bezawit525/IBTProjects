import type { Params } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import type { ConfigService } from './config.service.js';

export function buildLoggerConfig(config: ConfigService): Params {
  const level = config.get('LOG_LEVEL') ?? 'info';
  const isDev = config.get('NODE_ENV') === 'development';

  return {
    pinoHttp: {
      level,
      genReqId: (req) => {
        const incoming = req.headers['x-request-id'];
        return (Array.isArray(incoming) ? incoming[0] : incoming) || randomUUID();
      },
      customProps: (req) => ({
        requestId: req.id,
        phone: (req as typeof req & { body?: { phone?: string } }).body?.phone,
      }),
      redact: {
        paths: [
          'req.headers.authorization',
          'req.body.password',
          'req.body.refreshToken',
          'password',
          'passwordHash',
          'refreshHash',
          'refreshToken',
          'accessToken',
          '*.password',
          '*.passwordHash',
          '*.refreshHash',
          '*.refreshToken',
          '*.accessToken',
          'req.body.phone',
          'phone',
          'req.body.teleBirrPhone',
          'req.body.customer.phone',
          'req.body.email',
          'email',
          '*.email',
          '*.phone',
          '*.*.phone',
        ],
        censor: '[redacted]',
      },
      transport: isDev
        ? {
            target: 'pino-pretty',
            options: { colorize: true, singleLine: true },
          }
        : undefined,
    },
  };
}
