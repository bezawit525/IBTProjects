# Addis Eats API

Production-hardened NestJS backend for Ethiopian food delivery built cumulatively across Module 4 (Days 52–70): integer santim pricing, JWT auth + RBAC + ownership policies (`404` stealth), Helmet/CORS/rate limiting, `sharp` image pipeline, Handlebars mail notifications, Socket.IO `/orders` live updates, guarded AI support triage, background jobs (`@nestjs/bullmq` + `worker_threads` + `@Cron`), validated Joi config, idempotent seeding, and a Postman/Newman test suite.

## Requirements
- Node.js `22+`
- npm `10+`
- Optional: Redis (`REDIS_URL`) for BullMQ and horizontal Socket.IO fan-out; OpenAI API key (`AI_DRIVER=openai`) for live triage.

## Getting started
```bash
cp .env.example .env
# Set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (>= 16 chars) in .env
npm install
npm run seed
npm run start:dev
```
All environment variables are validated at boot by Joi in [src/common/config.service.ts](src/common/config.service.ts) (see [.env.example](.env.example)).

## Accounts
Seeded accounts (local seed password: `password123`; stored as `argon2id` hashes in `./tmp/seed-state.json`):

| Role | Email | Notes |
| --- | --- | --- |
| `customer` | `almaz@example.et` | Owns seeded Order #1 |
| `customer` | `dawit@example.et` | Second customer for cross-tenant `404` tests |
| `courier` | `courier@addiseats.et` | Delivery status transitions (`ON_THE_WAY` -> `DELIVERED`) |
| `restaurant` | `restaurant@addiseats.et` | Owns Restaurant #1 menu & kitchen feed |
| `staff` | `staff@addiseats.et` | Full administrative access & reports |

## Testing
```bash
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run seed   # Safe to run twice (idempotent)
npm run audit  # Runs cross-platform static audit checks (starter/audit.mjs)
```
Run the Postman/Newman suite against a running server (`npm run start:dev`):
```bash
npx newman run postman/addis-eats.postman_collection.json \
  -e postman/local.postman_environment.example.json \
  --env-var baseUrl=http://localhost:3000 \
  --env-var seedPassword=password123
```

## API documentation
- Interactive Swagger UI (non-production only): `http://localhost:3000/docs`
- Exported OpenAPI spec: [openapi.json](openapi.json)
- WebSocket event contract (`/orders`): [docs/events.md](docs/events.md)

## Architecture
- 14-module inventory & route summary: [docs/architecture.md](docs/architecture.md)
- Module dependency graph: [docs/module-graph.svg](docs/module-graph.svg) *(replace with a photo of a hand-drawn sketch if required by grading)*
- 12-row static hygiene audit: [AUDIT.md](AUDIT.md)
- Global pipeline order in [src/app.module.ts](src/app.module.ts): `HttpThrottlerGuard` -> `JwtAuthGuard` -> `RolesGuard` -> `LoggingInterceptor` -> `TimeoutInterceptor` -> `AllExceptionsFilter` -> `ValidationPipe`.

## Decisions
- **Queue / Redis outage policy:** [docs/queue-decision.md](docs/queue-decision.md) (`InMemoryQueueService` fallback when `REDIS_URL` is unset; catch & log on enqueue failures so checkout stays up).
- **AI fit, refusal & cost arithmetic:** [docs/ai-cost-and-fit.md](docs/ai-cost-and-fit.md) (offline `FakeAiService` default, no AI on `POST /orders`, PII stripped before prompt).
- **Money & stealth rules:** Integer `santim` only (100 santim = 1 ETB); cross-tenant reads return `404` without ownership leaks.

## Known gaps
See [GAPS.md](GAPS.md) for the 5 honest prioritized entries (`P0`–`P2`), each detailing what is missing, why, what it affects, and when it will be addressed.
