import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'node:path';
import helmet from 'helmet';
import { readBootstrapEnv, type ConfigService } from './common/config.service.js';

export function getAllowedOrigins(config?: ConfigService): string[] {
  const raw =
    config?.get('CORS_ORIGINS') ??
    config?.get('WEB_ORIGIN') ??
    readBootstrapEnv('CORS_ORIGINS') ??
    readBootstrapEnv('WEB_ORIGIN') ??
    'https://addiseats.et,https://kitchen.addiseats.et';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function configureApp(
  app: NestExpressApplication,
  config?: ConfigService,
): void {
  app.use(helmet());
  app.useBodyParser('json', { limit: '100kb' });
  app.useBodyParser('urlencoded', { limit: '100kb', extended: true });

  app.enableCors({
    origin: getAllowedOrigins(config),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
    maxAge: 86_400,
  });

  const nodeEnv = config?.get('NODE_ENV') ?? readBootstrapEnv('NODE_ENV');
  if (nodeEnv !== 'production') {
    app.useStaticAssets(resolve(process.cwd(), 'public'), {
      prefix: '/live-client/',
    });
  }

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      stopAtFirstError: false,
    }),
  );
}
