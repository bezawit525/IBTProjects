import type { OrderStatus } from '../orders/order.types.js';

export const NOTIFICATIONS_QUEUE_NAME = 'notifications';
export const NOTIFICATIONS_QUEUE = Symbol('NOTIFICATIONS_QUEUE');

export type NotificationJobName =
  | 'order-confirmed'
  | 'order-status'
  | 'triage-support-message'
  | 'sweep-orphans';

export interface NotificationJobDataMap {
  'order-confirmed': { orderId: number; reqId?: string };
  'order-status': {
    orderId: number;
    from: OrderStatus;
    to: OrderStatus;
    reqId?: string;
  };
  'triage-support-message': {
    messageId: number;
    reqId?: string;
    promptInput?: { text: string; customerName?: string; phone?: string };
  };
  'sweep-orphans': { reqId?: string };
}

export interface EnqueueOptions {
  jobId?: string;
  attempts?: number;
  backoffDelayMs?: number;
}

export interface QueueJob<K extends NotificationJobName = NotificationJobName> {
  id: string;
  name: K;
  data: NotificationJobDataMap[K];
  attemptsMade: number;
  maxAttempts: number;
  backoffDelayMs: number;
  failedReason?: string;
}

export interface NotificationsQueuePort {
  add<K extends NotificationJobName>(
    name: K,
    data: NotificationJobDataMap[K],
    options?: EnqueueOptions,
  ): Promise<{ id: string }>;
  getFailed(): Promise<QueueJob[]>;
  getCompleted(): Promise<QueueJob[]>;
  getDelayedCount(): Promise<number>;
}
