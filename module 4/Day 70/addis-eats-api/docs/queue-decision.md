# Addis Eats — Queue Architecture & Redis Outage Decision

## 1. Queue Topology (`notifications`)
- Backed by `@nestjs/bullmq` (`bullmq`) over Redis when `REDIS_URL` is configured.
- Default job options: `attempts: 5`, exponential backoff starting at `2000ms` (`2s, 4s, 8s, 16s`), `removeOnComplete: 1000`, `removeOnFail: false`.
- Registered job handlers inside `NotificationsProcessor`:
  1. `order-confirmed`: receives `{ orderId }`, reloads fresh order state from `OrdersService.findOne(orderId)`, enforces worker idempotency key `sent:order-confirmed:<orderId>`, and sends confirmation email.
  2. `triage-support-message`: receives `{ messageId }`, moves Day 67 support AI triage off the HTTP request path onto the queue.
  3. `sweep-orphans`: triggered weekly at `03:00` every Sunday (`Africa/Addis_Ababa`) by `MaintenanceService`, compares `StorageService.listKeys()` against restaurant/dish references, and deletes unreferenced files.

## 2. Outage & Local Offline Decision: **Catch, Log & Fall Back**
- In **development / CI without Redis** (`REDIS_URL` unset), `QueueProducerModule` falls back cleanly to `InMemoryQueueService` with identical `attempts: 5`, exponential backoff, `jobId` deduplication, failed-set inspection, and optional `QUEUE_SNAPSHOT_PATH` checkpointing across restarts, while logging a clear startup warning.
- In **production with `REDIS_URL` set**, enqueue callers wrap `.add(...)` with structured error logging instead of crashing `POST /orders` — checkout must still persist the order even if Redis experiences a brief network blip, and `app.enableShutdownHooks()` allows graceful worker drain on `SIGTERM`.
