import { type NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { io, type Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { ORDER_EVENTS, type OrderStatusEvent } from './../src/shared/events.js';

function onceWithTimeout<T>(
  emitter: ClientSocket,
  event: string,
  ms = 3000,
): Promise<T> {
  return new Promise((resolvePromise, rejectPromise) => {
    const timer = setTimeout(
      () => rejectPromise(new Error(`Timed out waiting for socket event '${event}'`)),
      ms,
    );
    emitter.once(event, (payload: T) => {
      clearTimeout(timer);
      resolvePromise(payload);
    });
  });
}

describe('Addis Eats API — Day 66 (WebSockets & Real-Time)', () => {
  let app: NestExpressApplication;
  let baseUrl: string;
  let tmpDir: string;

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer() as App)
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  beforeEach(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'addis-eats-d66-'));
    mkdirSync(tmpDir, { recursive: true });
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-day66-min32chars';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-day66-min32chars';
    process.env.UPLOAD_DIR = join(tmpDir, 'uploads');
    process.env.MAIL_TMP_DIR = join(tmpDir, 'mail');
    process.env.CORS_ORIGINS = 'http://localhost:3000,https://addiseats.et';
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

  afterEach(async () => {
    if (app) {
      await app.close();
    }
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('disconnects unauthenticated sockets, enforces OrderPolicy on watchOrder, and delivers live status updates', async () => {
    const almazToken = await loginAs('almaz@example.et');
    const staffToken = await loginAs('staff@addiseats.et');
    const restaurantToken = await loginAs('restaurant@addiseats.et');

    // Static test harness is served outside production
    const liveHtml = await request(app.getHttpServer() as App)
      .get('/live-client/live.html')
      .expect(200);
    expect(liveHtml.text).toContain('watchOrder');

    // Criterion 4: OrdersService imports nothing from OrdersGateway
    const serviceSrc = readFileSync(
      resolve(process.cwd(), 'src', 'orders', 'orders.service.ts'),
      'utf8',
    );
    expect(serviceSrc).not.toContain('orders.gateway');
    expect(serviceSrc).not.toContain('OrdersGateway');

    // Criterion 2: No token -> socket closes on its own
    const unauthSocket = io(`${baseUrl}/orders`, {
      transports: ['websocket'],
      reconnection: false,
    });
    const disconnected = await onceWithTimeout<string>(unauthSocket, 'disconnect');
    expect(typeof disconnected).toBe('string');
    unauthSocket.close();

    // Token in query string instead of auth payload is also rejected
    const querySocket = io(`${baseUrl}/orders?token=${almazToken}`, {
      transports: ['websocket'],
      reconnection: false,
    });
    const queryDisconnected = await onceWithTimeout<string>(querySocket, 'disconnect');
    expect(typeof queryDisconnected).toBe('string');
    querySocket.close();

    // Connect Almaz and Restaurant 1 sockets
    const almazSocket = io(`${baseUrl}/orders`, {
      auth: { token: almazToken },
      transports: ['websocket'],
      reconnection: false,
    });
    await onceWithTimeout(almazSocket, 'connect');

    const kitchenSocket = io(`${baseUrl}/orders`, {
      auth: { token: restaurantToken },
      transports: ['websocket'],
      reconnection: false,
    });
    await onceWithTimeout(kitchenSocket, 'connect');

    try {
      // Criterion 3: Almaz cannot watch Dawit's order (Order 2)
      const exceptionPromise = onceWithTimeout<{ message?: string } | string>(
        almazSocket,
        'exception',
      );
      almazSocket.emit('watchOrder', { orderId: 2 });
      const wsErr = await exceptionPromise;
      expect(JSON.stringify(wsErr)).toContain('Not found');

      // Almaz watches her own Order 1 -> ack { status: 'watching', orderId: 1 }
      const ack = await new Promise<{ status: string; orderId: number }>(
        (resolveAck) => {
          almazSocket.emit('watchOrder', { orderId: 1 }, resolveAck);
        },
      );
      expect(ack).toEqual({ status: 'watching', orderId: 1 });

      // Criterion 1 & 5: PATCH triggers 'order.status' fact event instantly
      const statusPromise = onceWithTimeout<OrderStatusEvent>(
        almazSocket,
        ORDER_EVENTS.status,
      );
      await request(app.getHttpServer() as App)
        .patch('/api/v1/orders/1/status')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'PREPARING' })
        .expect(200);

      const ev = await statusPromise;
      expect(ev.orderId).toBe(1);
      expect(ev.status).toBe('PREPARING');
      expect(typeof ev.at).toBe('string');

      // Restaurant kitchen room automatically receives new order.created events
      const createdPromise = onceWithTimeout<{
        orderId: number;
        restaurantId: number;
        status: string;
      }>(kitchenSocket, ORDER_EVENTS.created);

      const createdRes = await request(app.getHttpServer() as App)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${almazToken}`)
        .send({
          customerName: 'Almaz',
          area: 'Bole',
          phone: '0912345678',
          lines: [{ dishId: 1, quantity: 1 }],
        })
        .expect(201);

      const createdEv = await createdPromise;
      expect(createdEv.orderId).toBe((createdRes.body as { id: number }).id);
      expect(createdEv.restaurantId).toBe(1);
      expect(createdEv.status).toBe('PENDING');

      // Criterion 6: Reconnect re-joins and re-fetches missed transition
      almazSocket.disconnect();
      await request(app.getHttpServer() as App)
        .patch('/api/v1/orders/1/status')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'ON_THE_WAY' })
        .expect(200);

      const reconnectedSocket = io(`${baseUrl}/orders`, {
        auth: { token: almazToken },
        transports: ['websocket'],
        reconnection: false,
      });
      await onceWithTimeout(reconnectedSocket, 'connect');
      const rejoinAck = await new Promise<{
        status: string;
        orderId: number;
      }>((resolveAck) => {
        reconnectedSocket.emit('watchOrder', { orderId: 1 }, resolveAck);
      });
      expect(rejoinAck).toEqual({ status: 'watching', orderId: 1 });

      const catchUp = await request(app.getHttpServer() as App)
        .get('/api/v1/orders/1')
        .set('Authorization', `Bearer ${almazToken}`)
        .expect(200);
      expect((catchUp.body as { status: string }).status).toBe('ON_THE_WAY');
      reconnectedSocket.close();
    } finally {
      almazSocket.close();
      kitchenSocket.close();
    }
  });
});
