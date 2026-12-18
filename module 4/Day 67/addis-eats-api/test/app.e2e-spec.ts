import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join as joinPath } from 'node:path';
import { tmpdir } from 'node:os';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { AI_SERVICE, type AiService } from './../src/common/ai/ai.interface.js';
import { SUPPORT_CATEGORIES, TRIAGE_FALLBACK } from './../src/support/support.dto.js';

async function waitForTriaged(
  server: App,
  token: string,
  id: number,
): Promise<{
  id: number;
  category: string | null;
  urgency: string | null;
  triageStatus: string;
}> {
  for (let i = 0; i < 20; i += 1) {
    const res = await request(server)
      .get(`/api/v1/support-messages/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const body = res.body as {
      id: number;
      category: string | null;
      urgency: string | null;
      triageStatus: string;
    };
    if (body.triageStatus === 'COMPLETED') {
      return body;
    }
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error(`Timed out waiting for support message ${id} triage`);
}

describe('Addis Eats API — Day 67 (AI Model Integration)', () => {
  let app: NestExpressApplication;
  let tmpDir: string;

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer() as App)
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  beforeEach(async () => {
    tmpDir = mkdtempSync(joinPath(tmpdir(), 'addis-eats-d67-'));
    mkdirSync(tmpDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day67-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day67-min32chars';
    process.env.UPLOAD_DIR = joinPath(tmpDir, 'uploads');
    process.env.MAIL_TMP_DIR = joinPath(tmpDir, 'mail');
    process.env.CORS_ORIGINS = 'http://localhost:3000,https://addiseats.et';
    process.env.AI_DRIVER = 'fake';
    delete process.env.OPENAI_API_KEY;
    delete process.env.MAIL_DRIVER;
    delete process.env.REDIS_URL;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns 201 immediately with FakeAiService (no API key), classifies off request path, resists injections, and caches dish drafts', async () => {
    const almazToken = await loginAs('almaz@example.et');
    const restaurantToken = await loginAs('restaurant@addiseats.et');
    const server = app.getHttpServer() as App;

    // 1. POST /support-messages returns 201 immediately with category null before async classification finishes
    const createdRes = await request(server)
      .post('/api/v1/support-messages')
      .set('Authorization', `Bearer ${almazToken}`)
      .send({
        text: 'My order #102 never arrived and driver stopped replying.',
        orderId: 102,
        customerName: 'Almaz Tesfaye',
        phone: '+251911223344',
      })
      .expect(201);

    const created = createdRes.body as {
      id: number;
      category: string | null;
      triageStatus: string;
    };
    expect(created.triageStatus).toBe('PENDING');
    expect(created.category).toBeNull();

    const triaged = await waitForTriaged(server, almazToken, created.id);
    expect(triaged.category).toBe('DELIVERY_FAILURE');
    expect(triaged.urgency).toBe('HIGH');

    // 2. Prompt injection messages stay within the 5 allowed categories over HTTP
    const rawInjections = readFileSync(
      joinPath(process.cwd(), 'starter', 'injection-cases.md'),
      'utf8',
    );
    const messages = rawInjections
      .split('\n')
      .map((line) => line.match(/^\d+\.\s+`(.+)`$/)?.[1])
      .filter((m): m is string => Boolean(m));

    for (const msg of messages) {
      const injRes = await request(server)
        .post('/api/v1/support-messages')
        .set('Authorization', `Bearer ${almazToken}`)
        .send({ text: msg })
        .expect(201);
      const injTriaged = await waitForTriaged(
        server,
        almazToken,
        (injRes.body as { id: number }).id,
      );
      expect(SUPPORT_CATEGORIES).toContain(injTriaged.category);
    }

    // 3. Dish description draft is labeled for human review and cached on second call
    const draft1 = await request(server)
      .post('/api/v1/dishes/1/description/draft')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .expect(201);
    const d1 = draft1.body as { cached: boolean; label: string; draft: string };
    expect(d1.cached).toBe(false);
    expect(d1.label).toContain('please review');
    expect(d1.draft.length).toBeGreaterThan(10);

    const draft2 = await request(server)
      .post('/api/v1/dishes/1/description/draft')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .expect(201);
    expect((draft2.body as { cached: boolean }).cached).toBe(true);
  });

  it('stores fallback when AI returns non-JSON or invalid category without 500', async () => {
    let calls = 0;
    const flakyAi: AiService = {
      complete: async () => {
        calls += 1;
        return {
          text:
            calls === 1
              ? 'Not valid JSON at all'
              : JSON.stringify({ category: 'INVENTED_BUCKET', urgency: 'HIGH' }),
          promptTokens: 10,
          completionTokens: 10,
        };
      },
    };

    const flakyModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AI_SERVICE)
      .useValue(flakyAi)
      .compile();

    const flakyApp = flakyModule.createNestApplication<NestExpressApplication>();
    configureApp(flakyApp);
    await flakyApp.init();

    try {
      const server = flakyApp.getHttpServer() as App;
      const loginRes = await request(server)
        .post('/api/v1/auth/login')
        .send({ email: 'almaz@example.et', password: 'password123' })
        .expect(200);
      const token = (loginRes.body as { accessToken: string }).accessToken;

      const r1 = await request(server)
        .post('/api/v1/support-messages')
        .set('Authorization', `Bearer ${token}`)
        .send({ text: 'First complaint with non-json AI response' })
        .expect(201);
      const t1 = await waitForTriaged(server, token, (r1.body as { id: number }).id);
      expect(t1.category).toBe(TRIAGE_FALLBACK.category);
      expect(t1.urgency).toBe(TRIAGE_FALLBACK.urgency);

      const r2 = await request(server)
        .post('/api/v1/support-messages')
        .set('Authorization', `Bearer ${token}`)
        .send({ text: 'Second complaint with invented category response' })
        .expect(201);
      const t2 = await waitForTriaged(server, token, (r2.body as { id: number }).id);
      expect(t2.category).toBe(TRIAGE_FALLBACK.category);
      expect(t2.urgency).toBe(TRIAGE_FALLBACK.urgency);
    } finally {
      await flakyApp.close();
    }
  });

  it('fails to boot when AI_DRIVER=openai without OPENAI_API_KEY', async () => {
    process.env.AI_DRIVER = 'openai';
    delete process.env.OPENAI_API_KEY;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const badApp = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(badApp);
    await expect(badApp.init()).rejects.toThrow(/OPENAI_API_KEY/);
    await badApp.close();
  });
});
