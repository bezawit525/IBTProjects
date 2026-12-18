import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';

export function buildOpenApiDocument(app: NestExpressApplication): OpenAPIObject {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Addis Eats API')
    .setDescription(
      'Food delivery backend for Addis Ababa. Money is integer whole santim (100 santim = 1 ETB); TeleBirr phone numbers use 09xxxxxxxx or +2519xxxxxxxx. Order totals and unit prices are computed and snapshotted on the server.',
    )
    .setVersion('1.0')
    .addTag('auth', 'Registration, login, JWT rotation, identity and logout')
    .addTag('health', 'Load balancer health probe')
    .addTag('restaurants', 'Kitchens, menus and cover image uploads')
    .addTag('dishes', 'Menu items, edits, photographs and AI description drafts')
    .addTag('orders', 'Customer ordering, state transitions and access-scoped reads')
    .addTag('support-messages', 'Customer support submissions and async AI triage')
    .addTag('reports', 'Operational event-loop and worker_threads CSV reporting')
    .addTag('maintenance', 'Scheduled and staff-triggered storage maintenance')
    .addBearerAuth()
    .build();

  return SwaggerModule.createDocument(app, swaggerConfig);
}
