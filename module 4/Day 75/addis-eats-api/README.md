# Addis Eats API

Production-hardened NestJS backend for Ethiopian food ordering and delivery across four roles (`customer`, `restaurant`, `courier`, `staff`), built in Module 4 (Days 51–74).

## Architecture Highlights
- **Integer Santim Pricing:** All dish prices, immutable `OrderLine.unitPriceSantim` snapshots, and order totals are computed in whole santim (`100 santim = 1 ETB`).
- **Uniform Pagination & Errors:** Every collection endpoint returns `Page<T>` (`{ items, total, page, pageSize }`), and all errors emit the 5-field envelope `{ statusCode, message, path, timestamp, requestId }`.
- **RBAC, Policies & Security:** Argon2id passwords, HS256 JWT access/refresh rotation, `@Public()` / `@Roles(...)` guards, `OrderPolicy` (`404` stealth on stranger reads), `DishPolicy`, strict `forbidNonWhitelisted` DTOs, Helmet, CORS allowlist, 100 KB payload limits, and route-level rate limiting.
- **Domain Events, Sockets & Queues:** `OrdersService` and `DishesService` emit domain events consumed by `/orders` and `/restaurants` WebSocket gateways (room-targeted `order:<id>` and `restaurant:<id>`) and `NotificationsListener` -> BullMQ / `InMemoryQueueService` (`5` retries, exponential backoff).
- **Observability & Config:** Single Joi-validated `ConfigService`, structured `nestjs-pino` logs carrying `reqId` from HTTP ingress through background queue completion, and zero PII/token/phone leakage.

## Prerequisites
- Node.js `v22+`
- npm `10+`
- Optional: Docker (`docker-compose.yml` provides `redis:7-alpine` for BullMQ + multi-instance Socket.IO) and `OPENAI_API_KEY` (`AI_DRIVER=openai`).

## Quick Start
```bash
cp .env.example .env
# Set 32+ character JWT_ACCESS_SECRET and JWT_REFRESH_SECRET in .env
npm install
npm run seed
npm run start:dev
```
Optional Redis background stack:
```bash
docker compose up -d
```
Interactive Swagger UI runs in non-production environments at `http://localhost:3000/docs`. Export `openapi.json` without binding a port via:
```bash
npm run docs:export
```

## Verification Suite
```bash
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run seed
```
Live security & access scripts against a running API (`npm run start:prod`):
```bash
bash scripts/authz-matrix.sh   # 45 cells: 9 routes x 5 roles
bash scripts/attack.sh         # 13 security attacks incl. menu enumeration
```

## Documentation Index
- [DESIGN.md](DESIGN.md) — System design, Mermaid ER diagram, 6-transition state machine, endpoint contract, ADRs (Section 7 closed cleanly on Day 74)
- [SECURITY.md](SECURITY.md) — Day 63 OWASP baseline + Day 73 45-cell AuthZ & 13-attack audit
- [GAPS.md](GAPS.md) — Honest known limitations and considered/refused design trade-offs
- [AUDIT.md](AUDIT.md) — Static hygiene counts (`0` `process.env` reads outside config, `0` console logs)
- [docs/architecture.md](docs/architecture.md) — 14-module dependency graph and inventory
- [demo.md](demo.md) — 5-minute capstone demonstration script & fallback plan
- [REFLECTION.md](REFLECTION.md) — Module 4 retrospective & Module 5 handoff goals
