import {
  type INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';

describe('Addis Eats API — Day 61 (JWT Authentication)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day61-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day61-min32chars';
    process.env.JWT_ACCESS_EXPIRES_IN = '15m';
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

  it('allows public routes without a token and rejects protected routes with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/restaurants').expect(200);
    await request(app.getHttpServer()).get('/api/v1/dishes').expect(200);
    await request(app.getHttpServer()).get('/api/v1/orders').expect(401);
  });

  it('registers a user without returning passwordHash and returns 409 on duplicate', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'newuser@example.et', password: 'StrongPassword123!' })
      .expect(201);

    expect(res.body.email).toBe('newuser@example.et');
    expect(res.body.roles).toEqual(['customer']);
    expect(res.body.passwordHash).toBeUndefined();
    expect(res.body.refreshHash).toBeUndefined();

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'newuser@example.et', password: 'StrongPassword123!' })
      .expect(409);
  });

  it('returns the identical 401 message for unknown email and wrong password', async () => {
    const unknown = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.et', password: 'password123' })
      .expect(401);

    const wrongPass = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'almaz@example.et', password: 'wrong-password' })
      .expect(401);

    expect(unknown.body.message).toBe('Invalid credentials');
    expect(wrongPass.body.message).toBe('Invalid credentials');
  });

  it('issues access & refresh tokens, populates req.user, rejects tampered payload, and rotates refresh tokens', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'almaz@example.et', password: 'password123' })
      .expect(200);

    const { accessToken, refreshToken } = loginRes.body as {
      accessToken: string;
      refreshToken: string;
    };
    expect(accessToken).toBeDefined();
    expect(refreshToken).toBeDefined();

    // /auth/me returns req.user
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(meRes.body).toEqual({
      id: 1,
      email: 'almaz@example.et',
      roles: ['customer'],
    });

    // /orders works with Bearer token
    await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    // Tampered payload returns 401
    const [h, p, s] = accessToken.split('.');
    const tamperedPayload = (p[0] === 'A' ? 'B' : 'A') + p.slice(1);
    await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${h}.${tamperedPayload}.${s}`)
      .expect(401);

    // Refresh rotates both tokens and invalidates the old refresh token
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(200);
    expect(refreshRes.body.accessToken).toBeDefined();
    expect(refreshRes.body.refreshToken).toBeDefined();

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });

  it('enforces RolesGuard on staff routes using real JWT req.user', async () => {
    const customerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'almaz@example.et', password: 'password123' })
      .expect(200);

    await request(app.getHttpServer())
      .delete('/api/v1/orders/1')
      .set('Authorization', `Bearer ${customerLogin.body.accessToken}`)
      .expect(403);

    const staffLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'staff@addiseats.et', password: 'password123' })
      .expect(200);

    await request(app.getHttpServer())
      .delete('/api/v1/orders/1')
      .set('Authorization', `Bearer ${staffLogin.body.accessToken}`)
      .expect(204);
  });
});
