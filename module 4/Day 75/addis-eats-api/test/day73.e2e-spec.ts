import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { io } from 'socket.io-client';
import request from 'supertest';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { ConfigService } from './../src/common/config.service.js';
import {
  NOTIFICATIONS_QUEUE,
  type NotificationsQueuePort,
} from './../src/queue/queue.interface.js';

describe('Addis Eats API — Day 73 (45-Cell AuthZ Matrix, 13 Attacks, Room WS & Queued Status Events)', () => {
  let tmpDir: string;
  let app: NestExpressApplication;
  let baseUrl: string;
  let tokens: Record<'customer' | 'courier' | 'restaurant' | 'staff' | 'none', string>;

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  beforeEach(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'addis-eats-d73-'));
    mkdirSync(tmpDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day73-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day73-min32chars';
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
    const config = app.get(ConfigService);
    configureApp(app, config);
    await app.listen(0);
    const addr = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;

    tokens = {
      customer: await loginAs('almaz@example.et'),
      courier: await loginAs('courier@addiseats.et'),
      restaurant: await loginAs('restaurant@addiseats.et'),
      staff: await loginAs('staff@addiseats.et'),
      none: '',
    };
  }, 30_000);

  afterEach(async () => {
    await app.close();
    rmSync(tmpDir, { recursive: true, force: true });
  }, 15_000);

  it('passes all 45 cells (9 routes x 5 roles) in the Authorization Matrix', async () => {
    type RoleKey = keyof typeof tokens;
    const actors: RoleKey[] = ['customer', 'courier', 'restaurant', 'staff', 'none'];
    const matrix: Array<{
      label: string;
      method: 'get' | 'post' | 'patch';
      path: string;
      body?: Record<string, unknown>;
      actorOrder?: RoleKey[];
      expected: Record<RoleKey, number>;
    }> = [
      {
        label: 'GET /restaurants',
        method: 'get',
        path: '/api/v1/restaurants',
        expected: { customer: 200, courier: 200, restaurant: 200, staff: 200, none: 200 },
      },
      {
        label: 'GET /restaurants/1/dishes',
        method: 'get',
        path: '/api/v1/restaurants/1/dishes',
        expected: { customer: 200, courier: 200, restaurant: 200, staff: 200, none: 200 },
      },
      {
        label: 'PATCH /dishes/1 (restaurant #1 dish)',
        method: 'patch',
        path: '/api/v1/dishes/1',
        body: { priceSantim: 35000 },
        expected: { customer: 403, courier: 403, restaurant: 200, staff: 200, none: 401 },
      },
      {
        label: 'PATCH /dishes/3 (restaurant #2 dish)',
        method: 'patch',
        path: '/api/v1/dishes/3',
        body: { priceSantim: 40000 },
        expected: { customer: 403, courier: 403, restaurant: 403, staff: 200, none: 401 },
      },
      {
        label: 'POST /dishes/1/description/draft',
        method: 'post',
        path: '/api/v1/dishes/1/description/draft',
        expected: { customer: 403, courier: 403, restaurant: 201, staff: 201, none: 401 },
      },
      {
        label: 'POST /orders',
        method: 'post',
        path: '/api/v1/orders',
        body: { area: 'Bole', lines: [{ dishId: 1, quantity: 1 }] },
        expected: { customer: 201, courier: 403, restaurant: 403, staff: 201, none: 401 },
      },
      {
        label: 'GET /orders/2 (Dawit order, courier #3)',
        method: 'get',
        path: '/api/v1/orders/2',
        expected: { customer: 404, courier: 200, restaurant: 404, staff: 200, none: 401 },
      },
      {
        label: 'PATCH /orders/3/status -> CANCELLED (from ON_THE_WAY)',
        method: 'patch',
        path: '/api/v1/orders/3/status',
        body: { status: 'CANCELLED' },
        actorOrder: ['customer', 'courier', 'restaurant', 'none', 'staff'],
        expected: { customer: 403, courier: 403, restaurant: 403, staff: 200, none: 401 },
      },
      {
        label: 'GET /orders/staff-only',
        method: 'get',
        path: '/api/v1/orders/staff-only',
        expected: { customer: 403, courier: 403, restaurant: 403, staff: 200, none: 401 },
      },
    ];

    let executed = 0;
    for (const row of matrix) {
      for (const role of row.actorOrder ?? actors) {
        const req = request(app.getHttpServer())[row.method](row.path);
        if (tokens[role]) {
          req.set('Authorization', `Bearer ${tokens[role]}`);
        }
        if (row.body) {
          req.send(row.body);
        }
        const res = await req;
        expect({ label: row.label, role, status: res.status }).toEqual({
          label: row.label,
          role,
          status: row.expected[role],
        });
        executed += 1;
      }
    }
    expect(executed).toBe(45);
  });

  it('blocks Attacks 11-13 (cross-tenant dish edit, mass assignment restaurantId, and 1..200 enumeration without 500s)', async () => {
    const server = app.getHttpServer();

    // Attack 11: restaurant #1 tries editing Yod Abyssinia dish #3
    const a11 = await request(server)
      .patch('/api/v1/dishes/3')
      .set('Authorization', `Bearer ${tokens.restaurant}`)
      .send({ priceSantim: 1000 });
    expect([403, 404]).toContain(a11.status);

    // Attack 12: mass assignment of restaurantId on PATCH /dishes/1
    await request(server)
      .patch('/api/v1/dishes/1')
      .set('Authorization', `Bearer ${tokens.restaurant}`)
      .send({ restaurantId: 2 })
      .expect(400);

    // Attack 13: enumerate /restaurants/1..200/dishes -> only 200/404, 0 server errors
    for (let id = 1; id <= 200; id += 1) {
      const res = await request(server).get(`/api/v1/restaurants/${id}/dishes`);
      expect([200, 404]).toContain(res.status);
    }
  });

  it('routes order.status.changed to the notifications queue (order-status job) AND delivers dish.updated only to the owning restaurant room', async () => {
    const queue = app.get<NotificationsQueuePort>(NOTIFICATIONS_QUEUE);
    const server = app.getHttpServer();

    // 1. Order status change -> NotificationsListener -> queue job 'order-status'
    await request(server)
      .patch('/api/v1/orders/1/status')
      .set('Authorization', `Bearer ${tokens.restaurant}`)
      .send({ status: 'PREPARING' })
      .expect(200);

    let completedNames: string[] = [];
    for (let i = 0; i < 30; i += 1) {
      const done = await queue.getCompleted();
      completedNames = done.map((j) => `${j.name}:${j.id}`);
      if (completedNames.includes('order-status:order-status:1:PREPARING')) {
        break;
      }
      await new Promise((r) => setTimeout(r, 25));
    }
    expect(completedNames).toContain('order-status:order-status:1:PREPARING');

    // 2. Targeted WebSocket push on /restaurants: Restaurant #1 gets dish.updated, customer does NOT
    const restSocket = io(`${baseUrl}/restaurants`, {
      auth: { token: tokens.restaurant },
      transports: ['websocket'],
      forceNew: true,
    });
    const custSocket = io(`${baseUrl}/restaurants`, {
      auth: { token: tokens.customer },
      transports: ['websocket'],
      forceNew: true,
    });

    try {
      await Promise.all([
        new Promise<void>((res, rej) => {
          restSocket.once('connect', () => res());
          restSocket.once('connect_error', rej);
        }),
        new Promise<void>((res, rej) => {
          custSocket.once('connect', () => res());
          custSocket.once('connect_error', rej);
        }),
      ]);

      const restEvents: Array<{ dishId: number; priceSantim: number }> = [];
      const custEvents: unknown[] = [];
      restSocket.on('dish.updated', (payload: { dishId: number; priceSantim: number }) => {
        restEvents.push(payload);
      });
      custSocket.on('dish.updated', (payload: unknown) => {
        custEvents.push(payload);
      });

      await request(server)
        .patch('/api/v1/dishes/1')
        .set('Authorization', `Bearer ${tokens.restaurant}`)
        .send({ priceSantim: 36500 })
        .expect(200);

      for (let i = 0; i < 20; i += 1) {
        if (restEvents.length > 0) break;
        await new Promise((r) => setTimeout(r, 25));
      }

      // Give customer socket a quiet settle window to prove non-delivery
      await new Promise((r) => setTimeout(r, 100));

      expect(restEvents).toHaveLength(1);
      expect(restEvents[0].dishId).toBe(1);
      expect(restEvents[0].priceSantim).toBe(36500);
      expect(custEvents).toHaveLength(0);
    } finally {
      restSocket.disconnect();
      custSocket.disconnect();
    }
  });
});
