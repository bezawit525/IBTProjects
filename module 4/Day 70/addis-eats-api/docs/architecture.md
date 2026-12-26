# Addis Eats API — System Architecture (Day 70 Capstone)

## Module Dependency Diagram

```text
                        ┌──────────────────────┐
                        │      AppModule       │
                        └──────────┬───────────┘
         ┌──────────────┬──────────┼──────────┬───────────────┐
         ▼              ▼          ▼          ▼               ▼
   ConfigModule    StorageModule MailModule AiModule   QueueProducerModule
    (@Global)       (@Global)    (@Global)  (@Global)      (@Global)
         │                                                    ▲
         ├───────────────────┬───────────────┬────────────────┤
         ▼                   ▼               ▼                ▼
    UsersModule         AuthModule     OrdersModule     SupportModule
         │                   │          (Gateway + WS)        │
         ▼                   ▼               │                ▼
 RestaurantsModule      DishesModule         └───────► QueueWorkerModule
                                                     (NotificationsProcessor
                                                      + MaintenanceService)
```

## 14-Module Inventory Table

| # | Area / Module | Primary Files | Transport / Endpoints | Persistence / Driver | Verification Coverage |
| --- | --- | --- | --- | --- | --- |
| 1 | Configuration | `src/common/config.service.ts` | Boot env validation (`@nestjs/config` + Joi) | Process env + `.env` | E2E invalid-env boot + unit |
| 2 | Observability & Logging | `src/common/logger.config.ts`, `src/common/interceptors/logging.interceptor.ts`, `src/common/middleware/request-id.middleware.ts` | Structured JSON (`nestjs-pino`), `x-request-id`, PII redaction | stdout + Pinot/JSON | Newman headers + E2E log redaction |
| 3 | Security & Exceptions | `src/app.setup.ts`, `src/common/filters/all-exceptions.filter.ts`, `src/common/guards/http-throttler.guard.ts` | Helmet, strict CORS, 100kb limit, `ValidationPipe`, Throttler, HTTP/WS filter | In-memory rate limits | Newman `04 Security` + E2E |
| 4 | Health | `src/health/health.controller.ts` | `GET /api/v1/health` (`@Public`, `@SkipThrottle`) | Stateless | Newman `00 Setup` + Day 68 `/health` lag check |
| 5 | Users | `src/users/users.module.ts`, `src/users/users.service.ts`, `src/users/users.seed.ts` | Internal user repository + lookup | Seeded in-memory + `argon2` hashes | Auth & RBAC E2E |
| 6 | Auth & JWT | `src/auth/auth.controller.ts`, `src/auth/auth.service.ts`, `src/common/guards/*`, `src/auth/strategies/jwt.strategy.ts` | `POST /api/v1/auth/{register,login,refresh,logout}`, `GET /api/v1/auth/me` | JWT access + refresh hash | Newman `00 Setup` / `03` / `04` |
| 7 | Restaurants | `src/restaurants/restaurants.controller.ts`, `src/restaurants/restaurants.service.ts` | `GET /api/v1/restaurants{,/:id,/:id/dishes}`, `POST /api/v1/restaurants/:id/image` | Seeded rows + `LocalStorageService` | Newman `01 Restaurants` + Day 64/68 |
| 8 | Dishes & AI Drafts | `src/dishes/dishes.controller.ts`, `src/dishes/dishes.service.ts` | `GET /api/v1/dishes{,/:id}`, `PATCH /api/v1/dishes/:id`, `POST /api/v1/dishes/:id/{image,description/draft}` | Seeded rows + in-memory draft cache | Newman `01 Restaurants` + Day 67 E2E |
| 9 | Storage & Images | `src/common/storage/{storage.module.ts,local-storage.service.ts,image-pipeline.service.ts}`, `src/common/pipes/required-image-file.pipe.ts` | Magic-byte inspection + `sharp` `.webp` transcode + thumb | Local disk (`UPLOAD_DIR`) | Day 64 upload E2E + Day 68 orphan sweep |
| 10 | Mail & Templates | `src/common/mail/*`, `src/notifications/notifications.service.ts`, `templates/*` | Handlebars confirmation templates + masked-email logging | `ConsoleMailerService` / `SmtpMailerService` | Day 65 mail E2E + Day 68 retry/idempotency |
| 11 | Orders & Real-Time WS | `src/orders/{orders.controller.ts,orders.service.ts,orders.gateway.ts}`, `src/common/policies/order.policy.ts`, `src/common/ws/*` | `GET/POST/PATCH/DELETE /api/v1/orders*`, WS namespace `/orders` (`watchOrder`, `order.created`, `order.status`, `order.cancelled`) | Seeded orders + `EventEmitter2` + optional `@socket.io/redis-adapter` | `order.policy.spec.ts` + Day 66 WS E2E + Newman `02` |
| 12 | Support Triage (AI) | `src/support/*`, `src/common/ai/*`, `prompts/*` | `POST/GET /api/v1/support-messages{,/:id}` | `FakeAiService` / `OpenAiService` + PII scrubbing | `support.service.spec.ts` (20/20 = 100%) + Newman `05 Async` |
| 13 | Queues, Worker Threads & Cron | `src/queue/*`, `src/reports/*`, `workers/csv.worker.mjs` | `GET /api/v1/reports/{blocking,csv-worker,loop-lag}`, `POST /api/v1/maintenance/sweep-orphans`, `@Processor('notifications')`, `@Cron('0 3 * * 0')` | `@nestjs/bullmq` (Redis) or `InMemoryQueueService` fallback + `worker_threads` | `notifications.processor.spec.ts` + Day 68 E2E |
| 14 | Postman Suite & Seeder | `postman/*`, `src/seed/seed.ts` | `npm run test:api`, `npm run seed` | Idempotent `tmp/seed-state.json` | 44 Newman requests / 89 assertions (0 failed) + double seed check |

## Route & Channel Summary
- **HTTP routes:** 29 versioned REST handlers under `/api/v1/*`
- **WebSocket handlers:** 1 namespace (`/orders`) emitting `order.created`, `order.status`, & `order.cancelled`, listening to `watchOrder` & `unwatchOrder`
- **Queue jobs & cron:** 3 queued handlers (`order-confirmed`, `triage-support-message`, `sweep-orphans`) + 1 Sunday 03:00 EAT cron trigger (`Africa/Addis_Ababa`)
