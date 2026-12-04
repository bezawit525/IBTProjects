import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import {
  MAILER,
  type MailerService,
  type SendMailInput,
} from './../src/common/mail/mail.interface.js';
import { maskEmail } from './../src/common/mail/mask-email.js';
import { NotificationsService } from './../src/notifications/notifications.service.js';
import type { Order } from './../src/orders/order.types.js';

describe('Addis Eats API — Day 65 (Email & Notifications)', () => {
  let app: NestExpressApplication & {
    getHttpServer(): App;
    init(): Promise<unknown>;
    close(): Promise<void>;
  };
  let mailTmpDir: string;

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  beforeEach(async () => {
    mailTmpDir = mkdtempSync(join(tmpdir(), 'addis-eats-mail-'));
    mkdirSync(mailTmpDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day65-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day65-min32chars';
    process.env.UPLOAD_DIR = join(mailTmpDir, 'uploads');
    process.env.MAIL_TMP_DIR = mailTmpDir;
    delete process.env.MAIL_DRIVER;
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
    rmSync(mailTmpDir, { recursive: true, force: true });
  });

  it('renders HTML and plain-text order confirmation to tmp/mail, masks logs, and sends once per orderPlaced', async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();

    const almaz = await loginAs('almaz@example.et');
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${almaz}`)
      .send({
        customerName: 'Almaz',
        area: 'Bole',
        phone: '0912345678',
        lines: [{ dishId: 1, quantity: 2 }],
      })
      .expect(201);

    // Give the off-request-path microtask/file write a moment to complete
    await new Promise((r) => setTimeout(r, 150));

    const files = readdirSync(mailTmpDir).filter((f) => f.endsWith('.html'));
    expect(files).toHaveLength(1);

    const html = readFileSync(join(mailTmpDir, files[0]), 'utf8');
    const txt = readFileSync(
      join(mailTmpDir, files[0].replace(/\.html$/, '.txt')),
      'utf8',
    );

    expect(html).toContain('Your order is confirmed');
    expect(html).toContain('Habesha 2000');
    expect(html).toContain('700.00 ETB');
    expect(html).toContain('2 × Kitfo');
    expect(html).toContain(`Track this order`);

    expect(txt).toContain('Habesha 2000');
    expect(txt).toContain('700.00 ETB');
    expect(txt).toContain('2 x Kitfo');
    expect(txt).toContain(`Order #${created.body.id}`);

    // Idempotency: calling orderPlaced twice sends once
    const notifications = app.get(NotificationsService);
    const orderObj = created.body as Order;
    await notifications.sendOrderPlacedAsync(orderObj);
    const filesAfterSecondCall = readdirSync(mailTmpDir).filter((f) =>
      f.endsWith('.html'),
    );
    expect(filesAfterSecondCall).toHaveLength(1);

    // Email masking check
    expect(maskEmail('almaz@example.et')).toBe('alm***@example.et');

    // ./tmp is in .gitignore
    const gitignore = readFileSync(
      resolve(process.cwd(), '.gitignore'),
      'utf8',
    );
    expect(gitignore).toMatch(/(^|\r?\n)(\.\/)?tmp\/?(\r?\n|$)/);
  });

  it('still returns 201 from POST /orders when the mailer provider throws (BrokenMailer)', async () => {
    const brokenMailer: MailerService = {
      send: async (_input: SendMailInput) => {
        throw new Error('Simulated mail provider outage');
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MAILER)
      .useValue(brokenMailer)
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();

    const almaz = await loginAs('almaz@example.et');
    const res = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${almaz}`)
      .send({
        customerName: 'Almaz',
        area: 'Bole',
        phone: '0912345678',
        lines: [{ dishId: 1, quantity: 1 }],
      })
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.totalSantim).toBe(35000);
    await new Promise((r) => setTimeout(r, 100));
  });
});
