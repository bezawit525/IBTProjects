# Known Gaps & Next Hardening Priorities — Addis Eats API

These 5 honest entries follow the required format (*What is missing / Why / What it affects / When*).

1. **[P0] Persistent database (PostgreSQL + migrations)**
   - **What is missing:** `UsersService`, `RestaurantsService`, `DishesService`, `OrdersService`, and `SupportService` store data in per-process memory (`Map`/arrays) initialized from seeds rather than PostgreSQL tables with migrations.
   - **Why:** Module 4 focused on HTTP architecture, security, async jobs, AI, WebSockets, and API testing before database persistence.
   - **What it affects:** Restarts and multi-instance deployments lose runtime mutations (`npm run seed` writes an idempotent `./tmp/seed-state.json` stand-in only).
   - **When:** Before any staging/production launch with real orders.

2. **[P1] External Redis required for multi-instance production**
   - **What is missing:** Redis is optional; when `REDIS_URL` is omitted, `QueueProducerModule` falls back to `InMemoryQueueService` and `ThrottlerModule` uses in-memory counters.
   - **Why:** Keeps local development and CI runnable without requiring a local Redis daemon.
   - **What it affects:** Rate limits, Socket.IO rooms, and queued jobs do not synchronize across multiple server processes without Redis.
   - **When:** During staging environment provisioning (set and require `REDIS_URL`).

3. **[P1] Persistent refresh-token JTI blocklist & worker idempotency store**
   - **What is missing:** Refresh rotation hashes live on in-memory user records, and `NotificationsProcessor` stores `processedIdempotencyKeys` in an in-memory `Set<string>`.
   - **Why:** Same pre-DB/pre-Redis boundary as gap #1.
   - **What it affects:** Process restarts clear sent-notification idempotency marks and prevent cross-instance logout-all / replay auditing.
   - **When:** Together with PostgreSQL and Redis rollout.

4. **[P2] Malware scanning before Sharp image processing**
   - **What is missing:** No antivirus/malware scanner (e.g., ClamAV) runs before uploaded bytes hit `sharp` and object storage.
   - **Why:** Out of scope for the Module 4 file-upload exercise, which already enforces magic-byte checks (`file-type`), 2 MB caps, and EXIF stripping.
   - **What it affects:** Reduces defense-in-depth against maliciously crafted upload payloads.
   - **When:** After initial launch, before opening uploads to untrusted restaurant accounts.

5. **[P2] Containerized CI with live Redis & OpenAI contract replay**
   - **What is missing:** Automated tests currently run against `FakeAiService` and `InMemoryQueueService` only.
   - **Why:** Avoids external API keys and Docker dependencies in local grading runs.
   - **What it affects:** Redis/BullMQ serialization issues and live OpenAI response-shape changes are not caught automatically in CI.
   - **When:** When setting up the deployment CI pipeline.
