import { BullModule, InjectQueue } from '@nestjs/bullmq';
import {
  type DynamicModule,
  Global,
  Injectable,
  Module,
  type OnModuleInit,
} from '@nestjs/common';
import type { Queue } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { ConfigService, readBootstrapEnv } from '../common/config.service.js';
import { DishesModule } from '../dishes/dishes.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { RestaurantsModule } from '../restaurants/restaurants.module.js';
import { SupportModule } from '../support/support.module.js';
import { InMemoryQueueService } from './in-memory-queue.service.js';
import { MaintenanceController, MaintenanceService } from './maintenance.service.js';
import {
  BullNotificationsWorker,
  NotificationsProcessor,
} from './notifications.processor.js';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATIONS_QUEUE_NAME,
  type EnqueueOptions,
  type NotificationJobDataMap,
  type NotificationJobName,
  type NotificationsQueuePort,
  type QueueJob,
} from './queue.interface.js';

@Injectable()
class BullNotificationsQueueAdapter implements NotificationsQueuePort {
  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE_NAME) private readonly queue: Queue,
  ) {}

  async add<K extends NotificationJobName>(
    name: K,
    data: NotificationJobDataMap[K],
    options?: EnqueueOptions,
  ): Promise<{ id: string }> {
    const job = await this.queue.add(name, data, {
      jobId: options?.jobId,
      attempts: options?.attempts ?? 5,
      backoff: {
        type: 'exponential',
        delay: options?.backoffDelayMs ?? 2_000,
      },
    });
    return { id: String(job.id ?? options?.jobId ?? name) };
  }

  async getFailed(): Promise<QueueJob[]> {
    const failed = await this.queue.getFailed();
    return failed.map((j) => ({
      id: String(j.id ?? j.name),
      name: j.name as QueueJob['name'],
      data: j.data as QueueJob['data'],
      attemptsMade: j.attemptsMade,
      maxAttempts: j.opts.attempts ?? 5,
      backoffDelayMs: 2_000,
      failedReason: j.failedReason,
    }));
  }

  async getCompleted(): Promise<QueueJob[]> {
    const done = await this.queue.getCompleted();
    return done.map((j) => ({
      id: String(j.id ?? j.name),
      name: j.name as QueueJob['name'],
      data: j.data as QueueJob['data'],
      attemptsMade: j.attemptsMade,
      maxAttempts: j.opts.attempts ?? 5,
      backoffDelayMs: 2_000,
    }));
  }

  async getDelayedCount(): Promise<number> {
    return this.queue.getDelayedCount();
  }
}

@Injectable()
class QueueBootstrapLog implements OnModuleInit {
  constructor(
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(QueueBootstrapLog.name);
  }

  onModuleInit(): void {
    const redisUrl = this.config.get('REDIS_URL');
    if (!redisUrl) {
      this.logger.warn(
        'REDIS_URL is not set; using in-memory notifications queue fallback (see docs/queue-decision.md)',
      );
    }
  }
}

@Global()
@Module({})
export class QueueProducerModule {
  static register(): DynamicModule {
    const hasRedis = Boolean(readBootstrapEnv('REDIS_URL'));
    if (hasRedis) {
      return {
        module: QueueProducerModule,
        global: true,
        imports: [
          BullModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => {
              const url = new URL(config.getOrThrow('REDIS_URL'));
              return {
                connection: {
                  host: url.hostname,
                  port: Number(url.port || 6379),
                  password: url.password || undefined,
                },
              };
            },
          }),
          BullModule.registerQueue({
            name: NOTIFICATIONS_QUEUE_NAME,
            defaultJobOptions: {
              attempts: 5,
              backoff: { type: 'exponential', delay: 2_000 },
              removeOnComplete: 1_000,
              removeOnFail: false,
            },
          }),
        ],
        providers: [
          InMemoryQueueService,
          BullNotificationsQueueAdapter,
          QueueBootstrapLog,
          {
            provide: NOTIFICATIONS_QUEUE,
            useExisting: BullNotificationsQueueAdapter,
          },
        ],
        exports: [NOTIFICATIONS_QUEUE, InMemoryQueueService, BullModule],
      };
    }

    return {
      module: QueueProducerModule,
      global: true,
      providers: [
        InMemoryQueueService,
        QueueBootstrapLog,
        {
          provide: NOTIFICATIONS_QUEUE,
          useExisting: InMemoryQueueService,
        },
      ],
      exports: [NOTIFICATIONS_QUEUE, InMemoryQueueService],
    };
  }
}

@Module({})
export class QueueWorkerModule {
  static register(): DynamicModule {
    const hasRedis = Boolean(readBootstrapEnv('REDIS_URL'));
    return {
      module: QueueWorkerModule,
      imports: [
        OrdersModule,
        NotificationsModule,
        SupportModule,
        RestaurantsModule,
        DishesModule,
      ],
      controllers: [MaintenanceController],
      providers: [
        NotificationsProcessor,
        MaintenanceService,
        ...(hasRedis ? [BullNotificationsWorker] : []),
      ],
      exports: [NotificationsProcessor, MaintenanceService],
    };
  }
}
