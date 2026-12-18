import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import newman from 'newman';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

interface PostmanItem {
  name: string;
  request?: unknown;
  item?: PostmanItem[];
}

function flattenRequests(items: PostmanItem[]): PostmanItem[] {
  const out: PostmanItem[] = [];
  for (const it of items) {
    if (it.item) {
      out.push(...flattenRequests(it.item));
    } else if (it.request) {
      out.push(it);
    }
  }
  return out;
}

describe('Addis Eats API — Day 69 (Postman Collection & Newman Suite)', () => {
  let app: NestExpressApplication;
  let baseUrl: string;
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'addis-eats-d69-'));
    mkdirSync(tmpDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day69-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day69-min32chars';
    process.env.UPLOAD_DIR = join(tmpDir, 'uploads');
    process.env.MAIL_TMP_DIR = join(tmpDir, 'mail');
    process.env.CORS_ORIGINS = 'http://localhost:3000,https://addiseats.et';
    process.env.AI_DRIVER = 'fake';
    process.env.QUEUE_BACKOFF_BASE_MS = '15';
    delete process.env.QUEUE_SNAPSHOT_PATH;
    delete process.env.MAIL_DRIVER;
    delete process.env.REDIS_URL;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0);
    const addr = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('has >= 35 collection requests, >= 50% negative tests, and passes 100% under Newman', async () => {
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

    const collection = JSON.parse(readFileSync(collectionPath, 'utf8')) as {
      item: PostmanItem[];
    };
    const requests = flattenRequests(collection.item);
    const negativeCount = requests.filter((r) =>
      r.name.includes('[Negative]'),
    ).length;

    expect(requests.length).toBeGreaterThanOrEqual(35);
    expect(negativeCount / requests.length).toBeGreaterThanOrEqual(0.5);

    const reportPath = join(process.cwd(), 'reports', 'api-report.html');
    const summary = await new Promise<{
      run: {
        failures: Array<{ error?: { message?: string }; source?: { name?: string } }>;
        stats: { assertions: { total: number; failed: number }; requests: { total: number } };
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
          reporter: {
            htmlextra: {
              export: reportPath,
            },
          },
        },
        (err, res) => {
          if (err) {
            rejectPromise(err);
            return;
          }
          resolvePromise(
            res as unknown as {
              run: {
                failures: Array<{
                  error?: { message?: string };
                  source?: { name?: string };
                }>;
                stats: {
                  assertions: { total: number; failed: number };
                  requests: { total: number };
                };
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
  }, 60_000);
});
