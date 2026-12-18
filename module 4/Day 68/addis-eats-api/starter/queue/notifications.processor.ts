import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import type { Job } from 'bullmq';

@Processor('notifications')
export class NotificationsProcessorStarter extends WorkerHost {
  async process(job: Job): Promise<unknown> {
    // Student task: handle 'order-confirmed', 'triage-support-message', 'sweep-orphans'
    void job;
    return null;
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job): void {
    void job;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, err: Error): void {
    void job;
    void err;
  }
}
