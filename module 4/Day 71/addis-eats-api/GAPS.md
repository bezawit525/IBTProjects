# Known Gaps & Next Hardening Priorities — Addis Eats API

These 5 gaps are ordered by production risk from current static/runtime inspection:

1. **[P0] Replace In-Memory Repositories with PostgreSQL + Prisma/TypeORM Migrations**
   - `UsersService`, `RestaurantsService`, `DishesService`, `OrdersService`, and `SupportService` currently store rows in per-process memory (`Map`/arrays) initialized from seeds. Multi-worker horizontal scaling or process restarts lose runtime state (`npm run seed` populates `./tmp/seed-state.json` idempotently as a pre-DB stand-in).

2. **[P1] Require External Redis in Multi-Instance Production (`QueueModule`, `RedisIoAdapter`, `ThrottlerStorage`)**
   - When `REDIS_URL` is omitted, `QueueProducerModule` intentionally falls back to `InMemoryQueueService` and `ThrottlerModule` defaults to in-memory counters. Production clusters need a shared Redis instance (plus `REDIS_URL` validation) so rate limits, Socket.IO rooms, and BullMQ jobs synchronize across containers.

3. **[P1] Persistent Refresh-Token JTI Blocklist / Session Store**
   - Refresh rotation hashes tokens per user record in memory. Moving refresh families to Redis or a DB table with explicit `revokedAt` audit trails allows multi-instance logout-all and replay detection.

4. **[P2] Asynchronous Virus/Malware Scanning Before Sharp Image Processing**
   - `RequiredImageFilePipe` validates magic bytes (`file-type`) and caps size at 2 MB before `sharp` strips EXIF and writes `.webp` thumbnails, but uploaded bytes are not scanned against an AV engine (e.g. ClamAV) prior to object storage.

5. **[P2] Containerized E2E CI Gate with Live Redis & OpenAI Contract Replay**
   - CI currently verifies Jest unit tests, E2E suites, and Newman against `FakeAiService` and `InMemoryQueueService`. Adding a `docker-compose` CI job running `REDIS_URL=redis://...` and recorded OpenAI schema fixtures would catch Redis/BullMQ serialization regressions automatically.
