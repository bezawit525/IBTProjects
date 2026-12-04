import {
  type INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';

describe('Addis Eats API — Day 62 (Authorization & Policies)', () => {
  let app: INestApplication<App>;

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  beforeEach(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day62-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day62-min32chars';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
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
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('enforces byte-identical 404 for stranger orders and non-existent orders, and 200 for owner/staff', async () => {
    const almaz = await loginAs('almaz@example.et');
    const dawit = await loginAs('dawit@example.et');
    const staff = await loginAs('staff@addiseats.et');

    await request(app.getHttpServer())
      .get('/api/v1/orders/1')
      .set('Authorization', `Bearer ${almaz}`)
      .expect(200);

    const strangerRes = await request(app.getHttpServer())
      .get('/api/v1/orders/1')
      .set('Authorization', `Bearer ${dawit}`)
      .expect(404);

    const missingRes = await request(app.getHttpServer())
      .get('/api/v1/orders/9999')
      .set('Authorization', `Bearer ${almaz}`)
      .expect(404);

    expect(strangerRes.body.statusCode).toBe(404);
    expect(missingRes.body.statusCode).toBe(404);
    expect(strangerRes.body.message).toBe('Order 1 not found');
    expect(missingRes.body.message).toBe('Order 9999 not found');

    await request(app.getHttpServer())
      .get('/api/v1/orders/1')
      .set('Authorization', `Bearer ${staff}`)
      .expect(200);
  });

  it('filters GET /orders collection by req.user role and ownership', async () => {
    const almaz = await loginAs('almaz@example.et');
    const dawit = await loginAs('dawit@example.et');
    const staff = await loginAs('staff@addiseats.et');

    const almazOrders = await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${almaz}`)
      .expect(200);
    expect(almazOrders.body).toHaveLength(2);
    expect(
      almazOrders.body.every((o: { customerId: number }) => o.customerId === 1),
    ).toBe(true);

    const dawitOrders = await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${dawit}`)
      .expect(200);
    expect(dawitOrders.body).toHaveLength(2);
    expect(
      dawitOrders.body.every((o: { customerId: number }) => o.customerId === 2),
    ).toBe(true);

    const allOrders = await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${staff}`)
      .expect(200);
    expect(allOrders.body).toHaveLength(4);
  });

  it('allows customer to cancel PENDING own order (204) and refuses ON_THE_WAY cancel (403)', async () => {
    const almaz = await loginAs('almaz@example.et');

    await request(app.getHttpServer())
      .post('/api/v1/orders/1/cancel')
      .set('Authorization', `Bearer ${almaz}`)
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/orders/3/cancel')
      .set('Authorization', `Bearer ${almaz}`)
      .expect(403);
  });

  it('allows courier to move assigned ON_THE_WAY -> DELIVERED and blocks other transitions', async () => {
    const courier = await loginAs('courier@addiseats.et');

    await request(app.getHttpServer())
      .patch('/api/v1/orders/3/status')
      .set('Authorization', `Bearer ${courier}`)
      .send({ status: 'CANCELLED' })
      .expect(403);

    const delivered = await request(app.getHttpServer())
      .patch('/api/v1/orders/3/status')
      .set('Authorization', `Bearer ${courier}`)
      .send({ status: 'DELIVERED' })
      .expect(200);
    expect(delivered.body.status).toBe('DELIVERED');
  });

  it('allows restaurant to edit only dishes on its own menu', async () => {
    const restaurant = await loginAs('restaurant@addiseats.et');

    const updated = await request(app.getHttpServer())
      .patch('/api/v1/dishes/1')
      .set('Authorization', `Bearer ${restaurant}`)
      .send({ priceSantim: 36000 })
      .expect(200);
    expect(updated.body.priceSantim).toBe(36000);

    await request(app.getHttpServer())
      .patch('/api/v1/dishes/3')
      .set('Authorization', `Bearer ${restaurant}`)
      .send({ priceSantim: 41000 })
      .expect(403);
  });

  it('enforces staff-only DELETE /orders/:id', async () => {
    const almaz = await loginAs('almaz@example.et');
    const staff = await loginAs('staff@addiseats.et');

    await request(app.getHttpServer())
      .delete('/api/v1/orders/1')
      .set('Authorization', `Bearer ${almaz}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete('/api/v1/orders/1')
      .set('Authorization', `Bearer ${staff}`)
      .expect(204);
  });
});
