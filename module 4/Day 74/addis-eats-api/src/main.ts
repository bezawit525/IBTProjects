import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { writeFileSync } from 'node:fs';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { ConfigService } from './common/config.service.js';
import { RedisIoAdapter } from './common/ws/redis-io.adapter.js';
import { buildOpenApiDocument } from './swagger.js';

async function bootstrap() {
  const exportOnly = process.argv.includes('--export-only');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  if (!exportOnly) {
    app.useLogger(app.get(Logger));
  }
  app.enableShutdownHooks();
  const config = app.get(ConfigService);
  configureApp(app, config);

  const document = buildOpenApiDocument(app);
  writeFileSync('openapi.json', JSON.stringify(document, null, 2));
  if (exportOnly) {
    await app.close();
    return;
  }

  const redisUrl = config.get('REDIS_URL');
  if (redisUrl) {
    const redisIoAdapter = new RedisIoAdapter(app);
    await redisIoAdapter.connectToRedis(redisUrl);
    app.useWebSocketAdapter(redisIoAdapter);
  }

  if (config.get('NODE_ENV') !== 'production') {
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }
  const port = Number(config.get('PORT') ?? 3000);
  await app.listen(port);
}
bootstrap().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
  process.exit(1);
});
