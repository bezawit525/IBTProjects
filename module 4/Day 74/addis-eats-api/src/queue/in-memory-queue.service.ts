import {
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { ConfigService } from '../common/config.service.js';
import { getRequestId } from '../common/request-context.js';
import type {
  EnqueueOptions,
  NotificationJobDataMap,
  NotificationJobName,
  NotificationsQueuePort,
  QueueJob,
} from './queue.interface.js';

export interface QueueLifecycleCallbacks {
  process(job: QueueJob): Promise<unknown>;
  onCompleted(job: QueueJob, elapsedMs: number): void;
  onFailed(job: QueueJob, err: Error): void;
}

@Injectable()
export class InMemoryQueueService
  implements NotificationsQueuePort, OnApplicationBootstrap, OnModuleDestroy
{
  private readonly knownJobIds = new Set<string>();
  private readonly completed: QueueJob[] = [];
  private readonly failed: QueueJob[] = [];
  private readonly activeOrDelayed = new Map<string, QueueJob>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private callbacks: QueueLifecycleCallbacks | null = null;
  private destroyed = false;
  private seq = 1;

  constructor(
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(InMemoryQueueService.name);
  }

  registerCallbacks(callbacks: QueueLifecycleCallbacks): void {
    this.callbacks = callbacks;
  }

  private get defaultBackoffMs(): number {
    const raw = this.config.get('QUEUE_BACKOFF_BASE_MS');
    const parsed = raw ? Number(raw) : 2_000;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 2_000;
  }

  private get snapshotPath(): string | undefined {
    return this.config.get('QUEUE_SNAPSHOT_PATH') || undefined;
  }

  onApplicationBootstrap(): void {
    const path = this.snapshotPath;
    if (!path || !existsSync(path)) {
      return;
    }

    try {
      const raw = readFileSync(path, 'utf8');
      const snapshot = JSON.parse(raw) as { pending?: QueueJob[] };
      rmSync(path, { force: true });
      const pending = snapshot.pending ?? [];
      if (pending.length > 0) {
        this.logger.info(
          { count: pending.length },
          'replaying unacked jobs from snapshot after restart',
        );
        for (const job of pending) {
          this.knownJobIds.add(job.id);
          this.scheduleExecution(job, 10);
        }
      }
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'failed to restore queue snapshot',
      );
    }
  }

  onModuleDestroy(): void {
    this.destroyed = true;
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();

    const path = this.snapshotPath;
    if (path && this.activeOrDelayed.size > 0) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(
        path,
        JSON.stringify({ pending: [...this.activeOrDelayed.values()] }),
      );
    }
  }

  async add<K extends NotificationJobName>(
    name: K,
    data: NotificationJobDataMap[K],
    options?: EnqueueOptions,
  ): Promise<{ id: string }> {
    const id = options?.jobId ?? `${name}:${this.seq++}`;
    if (options?.jobId && this.knownJobIds.has(options.jobId)) {
      return { id: options.jobId };
    }
    this.knownJobIds.add(id);

    const reqId = (data as { reqId?: string }).reqId ?? getRequestId();
    const job: QueueJob<K> = {
      id,
      name,
      data: { ...data, ...(reqId ? { reqId } : {}) },
      attemptsMade: 0,
      maxAttempts: options?.attempts ?? 5,
      backoffDelayMs: options?.backoffDelayMs ?? this.defaultBackoffMs,
    };

    this.logger.info(
      { reqId: reqId ?? null, job: name, id },
      'job queued',
    );
    this.scheduleExecution(job, 5);
    return { id };
  }

  async getFailed(): Promise<QueueJob[]> {
    return [...this.failed];
  }

  async getCompleted(): Promise<QueueJob[]> {
    return [...this.completed];
  }

  async getDelayedCount(): Promise<number> {
    return this.activeOrDelayed.size;
  }

  private scheduleExecution(job: QueueJob, delayMs: number): void {
    if (this.destroyed) {
      return;
    }
    this.activeOrDelayed.set(job.id, job);

    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (this.destroyed) {
        return;
      }
      void this.executeJob(job);
    }, delayMs);
    timer.unref();
    this.timers.add(timer);
  }

  private async executeJob(job: QueueJob): Promise<void> {
    if (!this.callbacks || this.destroyed) {
      return;
    }
    const started = Date.now();
    job.attemptsMade += 1;

    try {
      await this.callbacks.process(job);
      if (this.destroyed) {
        return;
      }
      this.activeOrDelayed.delete(job.id);
      this.completed.push({ ...job });
      this.callbacks.onCompleted(job, Date.now() - started);
    } catch (err) {
      if (this.destroyed) {
        return;
      }
      const error = err instanceof Error ? err : new Error(String(err));
      job.failedReason = error.message;
      this.callbacks.onFailed(job, error);

      if (job.attemptsMade < job.maxAttempts) {
        const nextDelay = job.backoffDelayMs * 2 ** (job.attemptsMade - 1);
        this.scheduleExecution(job, nextDelay);
      } else {
        this.activeOrDelayed.delete(job.id);
        this.failed.push({ ...job });
      }
    }
  }
}
