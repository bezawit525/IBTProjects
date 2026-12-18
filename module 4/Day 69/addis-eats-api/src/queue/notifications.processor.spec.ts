import 'reflect-metadata';
import type { PinoLogger } from 'nestjs-pino';
import { ConfigService } from '../common/config.service.js';
import type { StorageService } from '../common/storage/storage.interface.js';
import type { DishesService } from '../dishes/dishes.service.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { OrdersService } from '../orders/orders.service.js';
import type { RestaurantsService } from '../restaurants/restaurants.service.js';
import type { SupportService } from '../support/support.service.js';
import { InMemoryQueueService } from './in-memory-queue.service.js';
import { NotificationsProcessor } from './notifications.processor.js';

function createMockLogger(): PinoLogger {
  return {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    debug: () => undefined,
  } as unknown as PinoLogger;
}

describe('NotificationsProcessor & InMemoryQueueService (Day 68)', () => {
  it('retries a failing mailer 5 times with backoff, lands it in failed set, and logs attempts', async () => {
    process.env.QUEUE_BACKOFF_BASE_MS = '15';
    delete process.env.QUEUE_SNAPSHOT_PATH;

    const queue = new InMemoryQueueService(new ConfigService(), createMockLogger());
    const logs: Array<{ event: string; attempts: number }> = [];

    let mailAttempts = 0;
    const brokenNotifications = {
      sendOrderPlacedAsync: async () => {
        mailAttempts += 1;
        throw new Error('SMTP connection refused');
      },
    } as unknown as NotificationsService;

    const orders = {
      findOne: (id: number) => ({ id, customerId: 1, restaurantId: 1 }),
    } as unknown as OrdersService;

    const processor = new NotificationsProcessor(
      orders,
      brokenNotifications,
      {} as SupportService,
      { getReferencedKeys: () => [] } as unknown as RestaurantsService,
      { getReferencedKeys: () => [] } as unknown as DishesService,
      { listKeys: async () => [], delete: async () => undefined } as unknown as StorageService,
      queue,
      createMockLogger(),
    );

    queue.registerCallbacks({
      process: (job) => processor.processJob(job),
      onCompleted: (job) => logs.push({ event: 'completed', attempts: job.attemptsMade }),
      onFailed: (job) => logs.push({ event: 'failed', attempts: job.attemptsMade }),
    });

    await queue.add('order-confirmed', { orderId: 101 }, { jobId: 'order-confirmed:101' });

    for (let i = 0; i < 40; i += 1) {
      if ((await queue.getFailed()).length === 1) break;
      await new Promise((r) => setTimeout(r, 20));
    }

    const failed = await queue.getFailed();
    expect(failed).toHaveLength(1);
    expect(failed[0].attemptsMade).toBe(5);
    expect(mailAttempts).toBe(5);
    expect(logs.filter((l) => l.event === 'failed')).toHaveLength(5);
    queue.onModuleDestroy();
  });

  it('deduplicates repeated order-confirmed jobs so only one confirmation email is sent', async () => {
    process.env.QUEUE_BACKOFF_BASE_MS = '10';
    const queue = new InMemoryQueueService(new ConfigService(), createMockLogger());
    let sendCount = 0;
    const healthyNotifications = {
      sendOrderPlacedAsync: async () => {
        sendCount += 1;
      },
    } as unknown as NotificationsService;

    const orders = {
      findOne: (id: number) => ({ id, customerId: 1, restaurantId: 1 }),
    } as unknown as OrdersService;

    const processor = new NotificationsProcessor(
      orders,
      healthyNotifications,
      {} as SupportService,
      { getReferencedKeys: () => [] } as unknown as RestaurantsService,
      { getReferencedKeys: () => [] } as unknown as DishesService,
      { listKeys: async () => [], delete: async () => undefined } as unknown as StorageService,
      queue,
      createMockLogger(),
    );
    processor.onModuleInit();

    await queue.add('order-confirmed', { orderId: 202 }, { jobId: 'order-confirmed:202' });
    await queue.add('order-confirmed', { orderId: 202 }, { jobId: 'order-confirmed:202' });

    for (let i = 0; i < 20; i += 1) {
      if ((await queue.getCompleted()).length >= 1) break;
      await new Promise((r) => setTimeout(r, 15));
    }

    expect(sendCount).toBe(1);
    expect((await queue.getCompleted())).toHaveLength(1);
    queue.onModuleDestroy();
  });

  it('sweeps only unreferenced files from storage', async () => {
    const deleted: string[] = [];
    const storage: StorageService = {
      put: async () => undefined,
      delete: async (k) => {
        deleted.push(k);
      },
      listKeys: async () => [
        'dishes/keep.webp',
        'restaurants/keep-thumb.webp',
        'dishes/orphan-old.webp',
      ],
      urlFor: (k) => `/static/${k}`,
    };

    const queue = new InMemoryQueueService(new ConfigService(), createMockLogger());
    const processor = new NotificationsProcessor(
      {} as OrdersService,
      {} as NotificationsService,
      {} as SupportService,
      { getReferencedKeys: () => ['restaurants/keep-thumb.webp'] } as unknown as RestaurantsService,
      { getReferencedKeys: () => ['dishes/keep.webp'] } as unknown as DishesService,
      storage,
      queue,
      createMockLogger(),
    );

    const result = await processor.handleSweepOrphans();
    expect(result.deleted).toBe(1);
    expect(deleted).toEqual(['dishes/orphan-old.webp']);
    queue.onModuleDestroy();
  });
});
