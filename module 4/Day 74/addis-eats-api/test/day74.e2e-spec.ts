import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import request from 'supertest';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { ConfigService } from './../src/common/config.service.js';
import { buildOpenApiDocument } from './../src/swagger.js';

describe('Addis Eats API — Day 74 (OpenAPI Completeness, End-to-End reqId Correlation & Zero PII Leaks)', () => {
  let tmpDir: string;
  let app: NestExpressApplication;

  beforeEach(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'addis-eats-d74-'));
    mkdirSync(tmpDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day74-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day74-min32chars';
    process.env.UPLOAD_DIR = join(tmpDir, 'uploads');
    process.env.MAIL_TMP_DIR = join(tmpDir, 'mail');
    process.env.CORS_ORIGINS = 'http://localhost:3000,https://addiseats.et';
    process.env.AI_DRIVER = 'fake';
    process.env.QUEUE_BACKOFF_BASE_MS = '10';
    delete process.env.QUEUE_SNAPSHOT_PATH;
    delete process.env.MAIL_DRIVER;
    delete process.env.REDIS_URL;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bufferLogs: true,
    });
    app.useLogger(app.get(Logger));
    configureApp(app, app.get(ConfigService));
    await app.listen(0);
  }, 30_000);

  afterEach(async () => {
    await app.close();
    rmSync(tmpDir, { recursive: true, force: true });
  }, 15_000);

  it('correlates one reqId across HTTP ingress, domain order creation, response, job queued, and job completed with zero JWT/phone/email leaks', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'almaz@example.et', password: 'password123' })
      .expect(200);
    const token = (loginRes.body as { accessToken: string }).accessToken;

    const captured: string[] = [];
    const origWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: string | Uint8Array, ...rest: unknown[]) => {
      captured.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
      return origWrite(chunk, ...(rest as [BufferEncoding?, ((err?: Error) => void)?]));
    }) as typeof process.stdout.write;

    const traceId = 'trace-day74-e2e-correlation';
    try {
      await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`)
        .set('x-request-id', traceId)
        .send({
          area: 'Bole',
          phone: '+251911223344',
          lines: [{ dishId: 1, quantity: 1 }],
        })
        .expect(201);

      for (let i = 0; i < 30; i += 1) {
        if (captured.some((line) => line.includes(traceId) && line.includes('job completed'))) {
          break;
        }
        await new Promise((r) => setTimeout(r, 20));
      }
    } finally {
      process.stdout.write = origWrite;
    }

    const correlated = captured
      .join('')
      .split(/\r?\n/)
      .filter((line) => line.includes(traceId));

    const stages = ['request started', 'order created', 'request completed', 'job queued', 'job completed'];
    for (const stage of stages) {
      expect(correlated.some((line) => line.includes(stage))).toBe(true);
    }

    // Check every line emitted during the order + confirmation mail workflow
    const workflowLogs = captured.join('\n');
    expect(workflowLogs).not.toContain('eyJ');
    expect(workflowLogs).not.toContain('+251911223344');
    expect(workflowLogs).not.toContain('almaz@example.et');
  });

  it('builds a complete OpenAPI spec covering all core endpoints and schemas', () => {
    const doc = buildOpenApiDocument(app);
    const paths = Object.keys(doc.paths);
    expect(paths).toContain('/api/v1/health');
    expect(paths).toContain('/api/v1/auth/logout');
    expect(paths).toContain('/api/v1/restaurants/{id}/dishes');
    expect(paths).toContain('/api/v1/dishes/{id}');
    expect(paths).toContain('/api/v1/orders/{id}/status');
    expect(paths).toContain('/api/v1/support-messages/{id}');
    expect(paths).toContain('/api/v1/reports/csv-worker');
    expect(paths).toContain('/api/v1/maintenance/sweep-orphans');
    expect(paths.length).toBeGreaterThanOrEqual(20);
  });
});
