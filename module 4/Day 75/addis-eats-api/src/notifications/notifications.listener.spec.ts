import 'reflect-metadata';
import type { PinoLogger } from 'nestjs-pino';
import type { NotificationsQueuePort } from '../queue/queue.interface.js';
import type { OrderStatusChangedPayload } from '../shared/events.js';
import { NotificationsListener } from './notifications.listener.js';

function createMockLogger(): PinoLogger {
  return {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  } as unknown as PinoLogger;
}

describe('NotificationsListener (Day 73)', () => {
  it('enqueues order-status job with idempotent jobId on order.status.changed event', async () => {
    const calls: Array<{ name: string; data: unknown; options: unknown }> = [];
    const queue: NotificationsQueuePort = {
      add: async (name, data, options) => {
        calls.push({ name, data, options });
        return { id: (options as { jobId?: string })?.jobId ?? name };
      },
      getFailed: async () => [],
      getCompleted: async () => [],
      getDelayedCount: async () => 0,
    };

    const listener = new NotificationsListener(queue, createMockLogger());
    const payload: OrderStatusChangedPayload = {
      orderId: 42,
      from: 'PENDING',
      to: 'PREPARING',
      customerId: 1,
      courierId: 3,
      order: {
        id: 42,
        customerId: 1,
        restaurantId: 1,
        courierId: 3,
        customerName: 'Almaz',
        area: 'Bole',
        status: 'PREPARING',
        lines: [{ dishId: 1, name: 'Kitfo', quantity: 1, unitPriceSantim: 35000 }],
        totalSantim: 35000,
      },
    };

    await listener.onOrderStatusChanged(payload);

    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({
      name: 'order-status',
      data: { orderId: 42, from: 'PENDING', to: 'PREPARING' },
      options: { jobId: 'order-status:42:PREPARING' },
    });
  });

  it('enqueues order-confirmed job with idempotent jobId on order.internal.created event', async () => {
    const calls: Array<{ name: string; data: unknown; options: unknown }> = [];
    const queue: NotificationsQueuePort = {
      add: async (name, data, options) => {
        calls.push({ name, data, options });
        return { id: (options as { jobId?: string })?.jobId ?? name };
      },
      getFailed: async () => [],
      getCompleted: async () => [],
      getDelayedCount: async () => 0,
    };

    const listener = new NotificationsListener(queue, createMockLogger());
    await listener.onOrderCreated({
      id: 42,
      customerId: 1,
      restaurantId: 1,
      customerName: 'Almaz',
      area: 'Bole',
      status: 'PENDING',
      lines: [{ dishId: 1, name: 'Kitfo', quantity: 1, unitPriceSantim: 35000 }],
      totalSantim: 35000,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({
      name: 'order-confirmed',
      data: { orderId: 42 },
      options: { jobId: 'order-confirmed:42' },
    });
  });
});
