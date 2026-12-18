# Addis Eats API

## Overview
Addis Eats is a production-hardened NestJS backend powering Ethiopian food delivery workflows across customers, kitchens, couriers, and support staff. Built cumulatively from Module 4 Days 51–70, it enforces whole-santim integer money math, policy-based multi-tenant isolation (`404` stealth on cross-tenant reads), magic-byte image validation, queued transactional email, WebSocket order updates, guarded AI support triage, worker-thread CSV reporting, and automated Postman/Newman contract verification.

## Features
- **Authentication & RBAC:** Argon2id password hashing, JWT access/refresh rotation, `@Public()` opt-in, `@Roles(...)`, and `OrderPolicy` / `DishPolicyGuard` / `RestaurantPolicyGuard` ownership enforcement.
- **Security Hardening:** Helmet headers, allowlisted CORS, 100 KB payload limits, global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`), throttled login/registration, PII log redaction (`nestjs-pino`), and `x-request-id` correlation.
- **Media & Notifications:** `file-type` byte inspection + `sharp` EXIF stripping and `.webp` resizing (`LocalStorageService`), Handlebars HTML/text receipts rendered cleanly with idempotent keys.
- **Real-Time Orders:** Socket.IO `/orders` gateway authenticated on handshake via JWT (`WsAuthService`) with optional `@socket.io/redis-adapter` horizontal fan-out.
- **AI Support Triage & Drafts:** Versioned markdown prompts (`prompts/triage.system.md`), 20-case English + Amharic eval harness (`prompts/triage.cases.json`), strict DTO validation with safe fallback, and PII scrubbing (`minimiseForPrompt`).
- **Concurrency & Background Jobs:** `worker_threads` monthly CSV generator (`workers/csv.worker.mjs`), `monitorEventLoopDelay` instrumentation, `@nestjs/bullmq` queue with 5x exponential backoff (plus resilient `InMemoryQueueService` fallback when `REDIS_URL` is omitted), and weekly orphan-file cron sweep (`Africa/Addis_Ababa`).
- **Validated Startup Config & Idempotent Seeding:** `@nestjs/config` + Joi fail-fast environment schema and repeatable `npm run seed`.

## Prerequisites
- Node.js `v22+`
- npm `10+`
- Optional: Redis (`REDIS_URL`) for BullMQ & multi-instance Socket.IO adapter; OpenAI API key (`AI_DRIVER=openai`) for live LLM triage.

## Quick Start
```bash
cp .env.example .env
# Edit .env and set 32+ character JWT_ACCESS_SECRET and JWT_REFRESH_SECRET
npm install
npm run seed
npm run start:dev
```
Swagger API docs are served in non-production environments at `http://localhost:3000/docs`, and OpenAPI specs are exported to `openapi.json`.

## Configuration
All configuration keys are validated on boot by Joi inside `src/common/config.service.ts` (see `.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development \| test \| production` |
| `PORT` | `3000` | HTTP server port |
| `JWT_ACCESS_SECRET` | *(required, >= 16 chars)* | Access token signing secret |
| `JWT_REFRESH_SECRET` | *(required, >= 16 chars)* | Refresh token signing secret |
| `CORS_ORIGINS` | `http://localhost:3000,https://addiseats.et,https://kitchen.addiseats.et` | Allowed browser origins |
| `UPLOAD_DIR` | `./uploads` | Local object storage root |
| `MAIL_TMP_DIR` | `./tmp/mail` | Dev email `.html`/`.txt` output folder |
| `AI_DRIVER` | `fake` | `fake \| openai` |
| `OPENAI_API_KEY` | *(required if `AI_DRIVER=openai`)* | OpenAI secret key |
| `REDIS_URL` | *(optional)* | Enables BullMQ & Redis Socket.IO adapter; falls back in-memory when omitted |

## Scripts
- `npm run build` — Compile TypeScript with Nest CLI
- `npm run lint` — Type-aware lint (`oxlint --type-aware src/ test/`)
- `npm test` — Unit & prompt-evaluation Jest suites
- `npm run test:e2e` — End-to-end integration tests
- `npm run seed` — Run idempotent seed twice-safe script (`src/seed/seed.ts`)
- `npm run test:api` — Execute the 39+ request Postman suite via Newman (`reports/api-report.html`)
- `npm run audit` — Run static codebase audit checks (`starter/audit.sh` / grep matrix)

## Testing
```bash
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run seed
```
For interactive API verification against a running server (`npm run start:dev`):
```bash
npx newman run postman/addis-eats.postman_collection.json \
  -e postman/local.postman_environment.example.json \
  --env-var baseUrl=http://localhost:3000 \
  --env-var seedPassword=password123
```

## Architecture
See [docs/architecture.md](docs/architecture.md) for the 14-module inventory table, dependency diagram, and route/event summary, [AUDIT.md](AUDIT.md) for static hygiene counts, and [GAPS.md](GAPS.md) for prioritized next production milestones.
