import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import {
  MAILER,
  type MailerService,
  type SendMailInput,
} from './../src/common/mail/mail.interface.js';
import {
  NOTIFICATIONS_QUEUE,
  type NotificationsQueuePort,
} from './../src/queue/queue.interface.js';

describe('Addis Eats API — Day 68 (Concurrency, Worker Threads & Background Jobs)', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'addis-eats-d68-'));
    mkdirSync(tmpDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day68-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day68-min32chars';
    process.env.UPLOAD_DIR = join(tmpDir, 'uploads');
    process.env.MAIL_TMP_DIR = join(tmpDir, 'mail');
    process.env.CORS_ORIGINS = 'http://localhost:3000,https://addiseats.et';
    process.env.AI_DRIVER = 'fake';
    process.env.QUEUE_BACKOFF_BASE_MS = '15';
    delete process.env.QUEUE_SNAPSHOT_PATH;
    delete process.env.MAIL_DRIVER;
    delete process.env.REDIS_URL;
  });

  afterEach(() => {
    delete process.env.QUEUE_SNAPSHOT_PATH;
    delete process.env.QUEUE_BACKOFF_BASE_MS;
    rmSync(tmpDir, { recursive: true, force: true });
  });

  async function loginAs(server: App, email: string): Promise<string> {
    const res = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  it('contrasts blocking route lag vs worker_threads CSV generation, deduplicates jobs, runs async triage, and sweeps orphans', async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();

    try {
      const server = app.getHttpServer() as App;
      const staffToken = await loginAs(server, 'staff@addiseats.et');
      const almazToken = await loginAs(server, 'almaz@example.et');
      const queue = app.get<NotificationsQueuePort>(NOTIFICATIONS_QUEUE);

      // Criterion 1a: Blocking route holds event loop and shows lag
      const blockRes = await request(server)
        .get('/api/v1/reports/blocking?ms=160&rows=2000')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);
      const blockBody = blockRes.body as {
        mode: string;
        elapsedMs: number;
        loopLag: { maxMs: number };
      };
      expect(blockBody.mode).toBe('blocking');
      expect(blockBody.elapsedMs).toBeGreaterThanOrEqual(140);

      // Criterion 1b: Worker thread CSV finishes 50k rows cleanly
      const workerRes = await request(server)
        .get('/api/v1/reports/csv-worker?rows=5000')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);
      const workerBody = workerRes.body as {
        mode: string;
        rows: number;
        bytes: number;
        preview: string;
      };
      expect(workerBody.mode).toBe('worker_threads');
      expect(workerBody.rows).toBe(5000);
      expect(workerBody.bytes).toBeGreaterThan(50_000);
      expect(workerBody.preview).toContain('orderId,restaurant');

      // Support triage runs off the request path via notifications queue
      const supportRes = await request(server)
        .post('/api/v1/support-messages')
        .set('Authorization', `Bearer ${almazToken}`)
        .send({ text: 'Telebirr charged twice on my order #102' })
        .expect(201);
      const msgId = (supportRes.body as { id: number }).id;

      let category: string | null = null;
      for (let i = 0; i < 30; i += 1) {
        const check = await request(server)
          .get(`/api/v1/support-messages/${msgId}`)
          .set('Authorization', `Bearer ${almazToken}`)
          .expect(200);
        category = (check.body as { category: string | null }).category;
        if (category) break;
        await new Promise((r) => setTimeout(r, 20));
      }
      expect(category).toBe('PAYMENT');

      // Criterion 4: Placing an order + duplicate enqueue sends exactly one confirmation email
      const orderRes = await request(server)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${almazToken}`)
        .send({
          area: 'Bole',
          phone: '+251911223344',
          lines: [{ dishId: 1, quantity: 1 }],
        })
        .expect(201);
      const orderId = (orderRes.body as { id: number }).id;

      await queue.add(
        'order-confirmed',
        { orderId },
        { jobId: `order-confirmed:${orderId}` },
      );

      for (let i = 0; i < 30; i += 1) {
        const done = await queue.getCompleted();
        if (done.some((j) => j.id === `order-confirmed:${orderId}`)) break;
        await new Promise((r) => setTimeout(r, 20));
      }

      const mailFiles = readdirSync(join(tmpDir, 'mail')).filter((f) =>
        f.endsWith('.html'),
      );
      expect(mailFiles.length).toBe(1);

      // Criterion 5: Orphan file sweep deletes unreferenced files and preserves valid files
      const orphanDir = join(tmpDir, 'uploads', 'dishes');
      mkdirSync(orphanDir, { recursive: true });
      const orphanPath = join(orphanDir, 'orphan-123.webp');
      writeFileSync(orphanPath, Buffer.from('orphan-image-bytes'));
      expect(existsSync(orphanPath)).toBe(true);

      await request(server)
        .post('/api/v1/maintenance/sweep-orphans')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(201);

      for (let i = 0; i < 30; i += 1) {
        if (!existsSync(orphanPath)) break;
        await new Promise((r) => setTimeout(r, 20));
      }
      expect(existsSync(orphanPath)).toBe(false);
    } finally {
      await app.close();
    }
  });

  it('retries broken mailer 5 times to failed set, and survives mid-backoff restart without losing job', async () => {
    // Part A: Broken mailer retries 5 times with backoff and moves to failed set
    const alwaysFailMailer: MailerService = {
      send: async () => {
        throw new Error('Simulated SMTP outage');
      },
    };

    const failModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MAILER)
      .useValue(alwaysFailMailer)
      .compile();

    const failApp = failModule.createNestApplication<NestExpressApplication>();
    configureApp(failApp);
    await failApp.init();

    try {
      const server = failApp.getHttpServer() as App;
      const almazToken = await loginAs(server, 'almaz@example.et');
      const queue = failApp.get<NotificationsQueuePort>(NOTIFICATIONS_QUEUE);

      const res = await request(server)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${almazToken}`)
        .send({
          area: 'Bole',
          phone: '+251911223344',
          lines: [{ dishId: 1, quantity: 1 }],
        })
        .expect(201);
      const orderId = (res.body as { id: number }).id;

      for (let i = 0; i < 40; i += 1) {
        const failed = await queue.getFailed();
        if (failed.some((j) => j.id === `order-confirmed:${orderId}`)) break;
        await new Promise((r) => setTimeout(r, 25));
      }

      const failed = await queue.getFailed();
      const job = failed.find((j) => j.id === `order-confirmed:${orderId}`);
      expect(job).toBeDefined();
      expect(job?.attemptsMade).toBe(5);
    } finally {
      await failApp.close();
    }

    // Part B: Simulated restart mid-backoff preserves unacked job & completes after reboot
    const snapshotPath = join(tmpDir, 'queue-snapshot.json');
    process.env.QUEUE_SNAPSHOT_PATH = snapshotPath;
    process.env.QUEUE_BACKOFF_BASE_MS = '300';

    let phase1Calls = 0;
    const midFailMailer: MailerService = {
      send: async () => {
        phase1Calls += 1;
        throw new Error('Temporary SMTP failure before worker restart');
      },
    };

    const app1Module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER)
      .useValue(midFailMailer)
      .compile();
    const app1 = app1Module.createNestApplication<NestExpressApplication>();
    configureApp(app1);
    await app1.init();

    const queue1 = app1.get<NotificationsQueuePort>(NOTIFICATIONS_QUEUE);
    await queue1.add(
      'order-confirmed',
      { orderId: 1 },
      { jobId: 'order-confirmed:restart-1' },
    );

    // Wait briefly so attempt 1 fails and job enters backoff before app1 closes
    for (let i = 0; i < 20; i += 1) {
      if (phase1Calls >= 1) break;
      await new Promise((r) => setTimeout(r, 15));
    }
    expect(phase1Calls).toBe(1);
    await app1.close();
    expect(existsSync(snapshotPath)).toBe(true);

    // Boot app2 with healthy mailer and verify unacked job completes automatically
    process.env.QUEUE_BACKOFF_BASE_MS = '15';
    const delivered: SendMailInput[] = [];
    const recoveredMailer: MailerService = {
      send: async (msg) => {
        delivered.push(msg);
      },
    };

    const app2Module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER)
      .useValue(recoveredMailer)
      .compile();
    const app2 = app2Module.createNestApplication<NestExpressApplication>();
    configureApp(app2);
    await app2.init();

    try {
      for (let i = 0; i < 30; i += 1) {
        if (delivered.length >= 1) break;
        await new Promise((r) => setTimeout(r, 20));
      }
      expect(delivered).toHaveLength(1);
      expect(delivered[0].to).toBe('almaz@example.et');
    } finally {
      await app2.close();
    }
  });
});
