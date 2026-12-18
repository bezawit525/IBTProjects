import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { writeFileSync } from 'node:fs';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { ConfigService } from './common/config.service.js';
import { RedisIoAdapter } from './common/ws/redis-io.adapter.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  const config = app.get(ConfigService);
  configureApp(app, config);

  const redisUrl = config.get('REDIS_URL');
  if (redisUrl) {
    const redisIoAdapter = new RedisIoAdapter(app);
    await redisIoAdapter.connectToRedis(redisUrl);
    app.useWebSocketAdapter(redisIoAdapter);
  }

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Addis Eats API')
    .setDescription(
      'Food delivery for Addis Ababa. Money is in whole santim (100 santim = 1 ETB); TeleBirr phone numbers use the 09xxxxxxxx or +2519xxxxxxxx format. Order totals are computed from menu items on the server.',
    )
    .setVersion('1.0')
    .addTag('auth', 'Registration, login, JWT refresh and identity')
    .addTag('health', 'Load balancer health check')
    .addTag('restaurants', 'Kitchens that take orders')
    .addTag('dishes', 'Items on a restaurant menu')
    .addTag('orders', 'Customer orders and their status')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  writeFileSync('openapi.json', JSON.stringify(document, null, 2));
  if (config.get('NODE_ENV') !== 'production') {
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }
  const port = Number(config.get('PORT') ?? 3000);
  await app.listen(port);
}
void bootstrap();
