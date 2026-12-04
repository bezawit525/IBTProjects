import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { ImagePipelineService } from './../src/common/storage/image-pipeline.service.js';
import {
  STORAGE,
  type StorageService,
} from './../src/common/storage/storage.interface.js';

describe('Addis Eats API — Day 64 (File Uploads & Image Pipeline)', () => {
  let app: NestExpressApplication & {
    getHttpServer(): App;
    init(): Promise<unknown>;
    close(): Promise<void>;
  };
  let uploadDir: string;
  let realJpg: Buffer;
  let realPng: Buffer;
  let hugeJpg: Buffer;

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  beforeAll(async () => {
    const basePng = await sharp({
      create: {
        width: 1600,
        height: 1000,
        channels: 3,
        background: { r: 200, g: 80, b: 40 },
      },
    })
      .png()
      .toBuffer();

    realPng = basePng;
    realJpg = await sharp(basePng)
      .jpeg({ quality: 90 })
      .withExif({
        IFD0: { ImageDescription: 'Secret Kitchen GPS' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '9/1 1/1 20/1' },
      })
      .toBuffer();
    hugeJpg = Buffer.concat([
      realJpg,
      Buffer.alloc(2 * 1024 * 1024 + 50_000, 0),
    ]);
  });

  beforeEach(async () => {
    uploadDir = mkdtempSync(join(tmpdir(), 'addis-eats-d64-'));
    mkdirSync(uploadDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day64-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day64-min32chars';
    process.env.UPLOAD_DIR = uploadDir;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    rmSync(uploadDir, { recursive: true, force: true });
  });

  it('validates uploads: 201 for real JPEG/PNG, 413 over 2MB, 403 wrong role/owner, 400 missing/wrong field, 422 spoofed PHP/PDF', async () => {
    const restaurantToken = await loginAs('restaurant@addiseats.et');
    const customerToken = await loginAs('almaz@example.et');

    // 1. Valid JPEG -> 201, UUID name, WebP full & thumb, EXIF stripped
    const res1 = await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('file', realJpg, {
        filename: '../../etc/passwd.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    expect(res1.body.imageKey).toMatch(/^restaurants\/[0-9a-f-]+-jpg\.webp$/);
    expect(res1.body.thumbKey).toMatch(
      /^restaurants\/[0-9a-f-]+-jpg-thumb\.webp$/,
    );
    expect(res1.body.imageKey).not.toContain('passwd');

    const fullPath = join(uploadDir, res1.body.imageKey);
    const thumbPath = join(uploadDir, res1.body.thumbKey);
    expect(existsSync(fullPath)).toBe(true);
    expect(existsSync(thumbPath)).toBe(true);

    const fullBuf = await readFile(fullPath);
    const thumbBuf = await readFile(thumbPath);
    expect(thumbBuf.length).toBeLessThan(fullBuf.length);

    const fullMeta = await sharp(fullBuf).metadata();
    expect(fullMeta.format).toBe('webp');
    expect(fullMeta.width).toBeLessThanOrEqual(1200);
    expect(fullMeta.exif).toBeUndefined();

    // 2. Valid PNG for own dish -> 201
    const dishRes = await request(app.getHttpServer())
      .post('/api/v1/dishes/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('file', realPng, {
        filename: 'kitfo.png',
        contentType: 'image/png',
      })
      .expect(201);
    expect(dishRes.body.imageKey).toMatch(/^dishes\/[0-9a-f-]+-png\.webp$/);

    // 3. Over 2 MB -> 413
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('file', hugeJpg, {
        filename: 'huge.jpg',
        contentType: 'image/jpeg',
      })
      .expect(413);

    // 4. Customer role -> 403
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${customerToken}`)
      .attach('file', realJpg, {
        filename: 'cat.jpg',
        contentType: 'image/jpeg',
      })
      .expect(403);

    // 5. Other restaurant -> 403
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/2/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('file', realJpg, {
        filename: 'cat.jpg',
        contentType: 'image/jpeg',
      })
      .expect(403);

    // 6. No file -> 400
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .expect(400);

    // 7. Wrong field name -> 400
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('wrongfield', realJpg, {
        filename: 'cat.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    // 8. PDF renamed to .jpg -> 422
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('file', Buffer.from('%PDF-1.4\n'), {
        filename: 'menu.jpg',
        contentType: 'image/jpeg',
      })
      .expect(422);

    // 9. PHP web shell renamed to .jpg with type=image/jpeg -> 422
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('file', Buffer.from('<?php system($_GET["c"]); ?>'), {
        filename: 'shell.jpg',
        contentType: 'image/jpeg',
      })
      .expect(422);
  });

  it('deletes old keys on replacement, rolls back on DB failure, and blocks path traversal', async () => {
    const restaurantToken = await loginAs('restaurant@addiseats.et');

    // First upload
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('file', realJpg, {
        filename: 'first.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    // Second upload replaces first -> only 1 pair of files remains
    await request(app.getHttpServer())
      .post('/api/v1/restaurants/1/image')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .attach('file', realPng, {
        filename: 'second.png',
        contentType: 'image/png',
      })
      .expect(201);

    const files = readdirSync(join(uploadDir, 'restaurants'));
    expect(files).toHaveLength(2);

    // Failed DB write deletes newly stored files
    const pipeline = app.get(ImagePipelineService);
    const fakeFile = {
      originalname: 'test.jpg',
      mimetype: 'image/jpeg',
      size: realJpg.length,
      buffer: realJpg,
    } as Express.Multer.File;

    await expect(
      pipeline.processAndStore('restaurants', fakeFile, async () => {
        throw new Error('Simulated DB write failure');
      }),
    ).rejects.toThrow('Simulated DB write failure');

    expect(readdirSync(join(uploadDir, 'restaurants'))).toHaveLength(2);

    // Path traversal assertion in LocalStorageService
    const storage = app.get<StorageService>(STORAGE);
    await expect(
      storage.put('../escape.txt', Buffer.from('bad'), 'text/plain'),
    ).rejects.toThrow('Invalid storage key: path escape detected');
  });
});
