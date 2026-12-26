import { Injectable, Inject } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PinoLogger } from 'nestjs-pino';
import { getRequestId } from '../common/request-context.js';
import type { Order } from '../orders/order.types.js';
import {
  NOTIFICATIONS_QUEUE,
  type NotificationsQueuePort,
} from '../queue/queue.interface.js';
import {
  ORDER_INTERNAL_EVENTS,
  type OrderStatusChangedPayload,
} from '../shared/events.js';

@Injectable()
export class NotificationsListener {
  constructor(
    @Inject(NOTIFICATIONS_QUEUE) private readonly queue: NotificationsQueuePort,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(NotificationsListener.name);
  }

  @OnEvent(ORDER_INTERNAL_EVENTS.created)
  async onOrderCreated(order: Order): Promise<void> {
    const jobId = `order-confirmed:${order.id}`;
    const reqId = getRequestId();
    try {
      await this.queue.add(
        'order-confirmed',
        { orderId: order.id, ...(reqId ? { reqId } : {}) },
        { jobId },
      );
    } catch (err: unknown) {
      this.logger.error(
        {
          reqId: reqId ?? null,
          orderId: order.id,
          err: err instanceof Error ? err.message : String(err),
        },
        'failed to enqueue order-confirmed job',
      );
    }
  }

  @OnEvent(ORDER_INTERNAL_EVENTS.statusChanged)
  async onOrderStatusChanged(event: OrderStatusChangedPayload): Promise<void> {
    const jobId = `order-status:${event.orderId}:${event.to}`;
    const reqId = getRequestId();
    try {
      await this.queue.add(
        'order-status',
        {
          orderId: event.orderId,
          from: event.from,
          to: event.to,
          ...(reqId ? { reqId } : {}),
        },
        { jobId },
      );
    } catch (err: unknown) {
      this.logger.error(
        {
          reqId: reqId ?? null,
          orderId: event.orderId,
          to: event.to,
          err: err instanceof Error ? err.message : String(err),
        },
        'failed to enqueue order-status job',
      );
    }
  }
}
