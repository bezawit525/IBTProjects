import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

describe('Addis Eats API — Day 63 (API Security)', () => {
  let app: NestExpressApplication & INestAppAdapter;

  type INestAppAdapter = {
    getHttpServer(): App;
    init(): Promise<unknown>;
    close(): Promise<void>;
  };

  beforeEach(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day63-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day63-min32chars';
    process.env.CORS_ORIGINS =
      'https://addiseats.et,https://kitchen.addiseats.et';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('sets helmet headers (HSTS, X-Content-Type-Options, CSP) and removes X-Powered-By', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/restaurants')
      .expect(200);

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('allows configured CORS origins and blocks unapproved origins on preflight', async () => {
    const allowed = await request(app.getHttpServer())
      .options('/api/v1/orders')
      .set('Origin', 'https://addiseats.et')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://addiseats.et',
    );
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const denied = await request(app.getHttpServer())
      .options('/api/v1/orders')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects mass assignment (roles in registration) with 400 and NoSQL object injection with 400', async () => {
    const mass = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'mass@example.et',
        password: 'StrongPassword123!',
        roles: ['staff'],
      })
      .expect(400);
    expect(JSON.stringify(mass.body.message)).toContain('roles');

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'password123' })
      .expect(400);
  });

  it('rejects oversized JSON body (5 MB) with 413 Payload Too Large', async () => {
    const huge = {
      email: 'huge@example.et',
      password: 'a'.repeat(500 * 1024),
    };
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(huge)
      .expect(413);
    expect(res.body.statusCode).toBe(413);
    expect(res.body.stack).toBeUndefined();
  });

  it('rate-limits login after 5 attempts with 429 and Retry-After while leaving /restaurants (400 reads) and /health unblocked', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'dawit@example.et', password: 'wrong-password' })
        .expect(401);
    }

    const limited = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('x-request-id', 'rate-limit-req-1')
      .send({ email: 'dawit@example.et', password: 'wrong-password' })
      .expect(429);

    expect(limited.headers['retry-after']).toBeDefined();
    expect(limited.body.statusCode).toBe(429);
    expect(limited.body.requestId).toBe('rate-limit-req-1');

    // 400 restaurant reads in a minute still succeed
    for (let i = 0; i < 400; i++) {
      await request(app.getHttpServer()).get('/api/v1/restaurants').expect(200);
    }

    // /health is never throttled
    for (let i = 0; i < 10; i++) {
      const h = await request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200);
      expect(h.body).toEqual({ ok: true });
    }
  });
});
