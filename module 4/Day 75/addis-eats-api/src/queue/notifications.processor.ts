import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import {
  STORAGE,
  type StorageService,
} from '../common/storage/storage.interface.js';
import { DishesService } from '../dishes/dishes.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { RestaurantsService } from '../restaurants/restaurants.service.js';
import { SupportService } from '../support/support.service.js';
import { InMemoryQueueService } from './in-memory-queue.service.js';
import {
  NOTIFICATIONS_QUEUE_NAME,
  type NotificationJobDataMap,
  type QueueJob,
} from './queue.interface.js';

@Injectable()
export class NotificationsProcessor implements OnModuleInit {
  private readonly processedIdempotencyKeys = new Set<string>();

  constructor(
    private readonly orders: OrdersService,
    private readonly notifications: NotificationsService,
    private readonly support: SupportService,
    private readonly restaurants: RestaurantsService,
    private readonly dishes: DishesService,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly inMemoryQueue: InMemoryQueueService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(NotificationsProcessor.name);
  }

  onModuleInit(): void {
    this.inMemoryQueue.registerCallbacks({
      process: (job) => this.processJob(job),
      onCompleted: (job, elapsedMs) => this.logCompleted(job, elapsedMs),
      onFailed: (job, err) => this.logFailed(job, err),
    });
  }

  async processJob(job: QueueJob): Promise<unknown> {
    switch (job.name) {
      case 'order-confirmed':
        return this.handleOrderConfirmed(
          job.data as NotificationJobDataMap['order-confirmed'],
        );
      case 'order-status':
        return this.handleOrderStatus(
          job.data as NotificationJobDataMap['order-status'],
        );
      case 'triage-support-message':
        return this.handleTriageSupportMessage(
          job.data as NotificationJobDataMap['triage-support-message'],
        );
      case 'sweep-orphans':
        return this.handleSweepOrphans();
      default:
        throw new Error(`Unknown notifications job: ${String(job.name)}`);
    }
  }

  private async handleOrderConfirmed(data: { orderId: number }) {
    const key = `sent:order-confirmed:${data.orderId}`;
    if (this.processedIdempotencyKeys.has(key)) {
      return { skipped: true, reason: 'already-sent' };
    }

    // Always load fresh domain state rather than trusting stale job snapshots.
    const freshOrder = this.orders.findOne(data.orderId);
    await this.notifications.sendOrderPlacedAsync(freshOrder);
    this.processedIdempotencyKeys.add(key);
    return { sent: true, orderId: freshOrder.id };
  }

  private async handleOrderStatus(data: NotificationJobDataMap['order-status']) {
    const key = `sent:order-status:${data.orderId}:${data.to}`;
    if (this.processedIdempotencyKeys.has(key)) {
      return { skipped: true, reason: 'already-sent' };
    }

    const freshOrder = this.orders.findOne(data.orderId);
    await this.notifications.sendOrderStatusAsync(freshOrder, data.to);
    this.processedIdempotencyKeys.add(key);
    return { sent: true, orderId: freshOrder.id, to: data.to };
  }

  private async handleTriageSupportMessage(
    data: NotificationJobDataMap['triage-support-message'],
  ) {
    const key = `sent:triage:${data.messageId}`;
    if (this.processedIdempotencyKeys.has(key)) {
      return { skipped: true, reason: 'already-triaged' };
    }
    const updated = await this.support.classifyStoredMessage(
      data.messageId,
      data.promptInput,
    );
    this.processedIdempotencyKeys.add(key);
    return { triaged: Boolean(updated), messageId: data.messageId };
  }

  async handleSweepOrphans(): Promise<{ deleted: number; keys: string[] }> {
    const allKeys = await this.storage.listKeys();
    const referenced = new Set<string>([
      ...this.restaurants.getReferencedKeys(),
      ...this.dishes.getReferencedKeys(),
    ]);
    const orphans = allKeys.filter((k) => !referenced.has(k));
    for (const orphan of orphans) {
      await this.storage.delete(orphan);
    }
    this.logger.info(
      { deletedCount: orphans.length, scanned: allKeys.length },
      'orphan file sweep finished',
    );
    return { deleted: orphans.length, keys: orphans };
  }

  logCompleted(
    job: Pick<QueueJob, 'id' | 'name' | 'attemptsMade'> & {
      data?: { reqId?: string };
    },
    ms: number,
  ): void {
    this.logger.info(
      {
        reqId: job.data?.reqId ?? null,
        job: job.name,
        id: job.id,
        ms,
        attempts: job.attemptsMade,
      },
      'job completed',
    );
  }

  logFailed(
    job:
      | (Pick<QueueJob, 'id' | 'name' | 'attemptsMade'> & {
          data?: { reqId?: string };
        })
      | undefined,
    err: Error,
  ): void {
    this.logger.error(
      {
        reqId: job?.data?.reqId ?? null,
        job: job?.name ?? 'unknown',
        id: job?.id ?? 'unknown',
        attempts: job?.attemptsMade ?? 0,
        err: err.message,
      },
      'job failed',
    );
  }
}

@Processor(NOTIFICATIONS_QUEUE_NAME)
export class BullNotificationsWorker extends WorkerHost {
  constructor(private readonly core: NotificationsProcessor) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    return this.core.processJob({
      id: String(job.id ?? job.name),
      name: job.name as QueueJob['name'],
      data: job.data as QueueJob['data'],
      attemptsMade: job.attemptsMade,
      maxAttempts: job.opts.attempts ?? 5,
      backoffDelayMs: 2_000,
    });
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job): void {
    const elapsed =
      job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : 0;
    this.core.logCompleted(
      {
        id: String(job.id ?? job.name),
        name: job.name as QueueJob['name'],
        attemptsMade: job.attemptsMade + 1,
        data: job.data as { reqId?: string },
      },
      elapsed,
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, err: Error): void {
    this.core.logFailed(
      job
        ? {
            id: String(job.id ?? job.name),
            name: job.name as QueueJob['name'],
            attemptsMade: job.attemptsMade,
            data: job.data as { reqId?: string },
          }
        : undefined,
      err,
    );
  }
}
