import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import newman from 'newman';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { ConfigService } from './../src/common/config.service.js';
import { runSeed } from './../src/seed/seed.js';

describe('Addis Eats API — Day 70 (Capstone Integration & Audit)', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'addis-eats-d70-'));
    mkdirSync(tmpDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day70-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day70-min32chars';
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
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('fails fast via Joi validation when JWT_ACCESS_SECRET is missing or too short', async () => {
    const prev = process.env.JWT_ACCESS_SECRET;
    process.env.JWT_ACCESS_SECRET = 'too-short';

    try {
      const mod = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      await expect(mod.init()).rejects.toThrow(/JWT_ACCESS_SECRET/);
    } finally {
      process.env.JWT_ACCESS_SECRET = prev;
    }
  });

  it('runs the capstone seeder twice idempotently without duplicating rows or storing plain passwords', async () => {
    const seedFile = join(tmpDir, 'seed-state.json');

    const run1 = await runSeed(seedFile);
    expect(run1.action).toBe('seeded');
    expect(run1.counts).toEqual({
      users: 5,
      restaurants: 2,
      dishes: 6,
      orders: 4,
      supportMessages: 1,
    });

    const run2 = await runSeed(seedFile);
    expect(run2.action).toBe('unchanged');
    expect(run2.counts).toEqual(run1.counts);

    const saved = readFileSync(seedFile, 'utf8');
    expect(saved).not.toContain('password123');
    expect(saved).toContain('$argon2id$');
  });

  it('boots cleanly with validated @nestjs/config + Joi and passes full Newman API suite', async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const app = moduleFixture.createNestApplication<NestExpressApplication>();
    const config = app.get(ConfigService);
    configureApp(app, config);
    await app.listen(0);

    try {
      const addr = app.getHttpServer().address() as { port: number };
      const baseUrl = `http://127.0.0.1:${addr.port}`;
      const collectionPath = join(
        process.cwd(),
        'postman',
        'addis-eats.postman_collection.json',
      );
      const envPath = join(
        process.cwd(),
        'postman',
        'local.postman_environment.example.json',
      );
      const reportPath = join(tmpDir, 'api-report.html');

      const summary = await new Promise<{
        run: {
          failures: unknown[];
          stats: { assertions: { total: number; failed: number } };
        };
      }>((resolvePromise, rejectPromise) => {
        newman.run(
          {
            collection: collectionPath,
            environment: envPath,
            envVar: [
              { key: 'baseUrl', value: baseUrl },
              { key: 'seedPassword', value: 'password123' },
            ],
            reporters: ['cli', 'htmlextra'],
            reporter: { htmlextra: { export: reportPath } },
          },
          (err, res) => {
            if (err) {
              rejectPromise(err);
              return;
            }
            resolvePromise(
              res as unknown as {
                run: {
                  failures: unknown[];
                  stats: { assertions: { total: number; failed: number } };
                };
              },
            );
          },
        );
      });

      expect(summary.run.failures).toEqual([]);
      expect(summary.run.stats.assertions.failed).toBe(0);
      expect(summary.run.stats.assertions.total).toBeGreaterThanOrEqual(40);
      expect(existsSync(reportPath)).toBe(true);
    } finally {
      await app.close();
    }
  }, 60_000);
});
