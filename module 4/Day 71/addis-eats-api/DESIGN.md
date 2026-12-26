# Addis Eats API — Capstone System Design

## 1 Purpose and scope

Addis Eats API is a backend service for food ordering and delivery in Addis Ababa across four user roles (`customer`, `restaurant`, `courier`, `staff`). It exposes a versioned REST API (`/api/v1/*`) for account registration and JWT rotation, restaurant menus and dish image uploads, customer ordering with server-computed integer pricing, AI-assisted support triage and dish copy drafts, background notification queues, and authenticated Socket.IO updates.

This capstone design intentionally excludes payment gateway integration (TeleBirr or Chapa webhooks), an external PostgreSQL database (deferred to Module 5 behind repository/service interfaces), receipt PDF/endpoint generation (`GET /orders/:id/receipt`), and self-service user deletion (`DELETE /users/:id`). Money values are always handled as integer santim (100 santim = 1 ETB) inside the API core.

---

## 2 Data model

```mermaid
erDiagram
  USER ||--o{ ORDER : "places (customerId)"
  USER o|--o{ ORDER : "delivers (courierId, nullable)"
  USER ||--o{ SUPPORT_MESSAGE : "submits (customerId)"
  RESTAURANT ||--o{ DISH : "offers (restaurantId)"
  RESTAURANT ||--o{ ORDER : "fulfils (restaurantId)"
  ORDER ||--|{ ORDER_LINE : "contains"
  DISH ||--o{ ORDER_LINE : "referenced_by"
  ORDER o|--o{ SUPPORT_MESSAGE : "linked_to (orderId, nullable)"

  USER {
    int id PK
    string email UK
    string passwordHash
    string_array roles
    int restaurantId nullable
    string refreshHash nullable
  }
  RESTAURANT {
    int id PK
    string name
    string area
    boolean isOpen
    string imageKey nullable
  }
  DISH {
    int id PK
    int restaurantId FK
    string name
    int priceSantim
    boolean available
    string imageKey nullable
  }
  ORDER {
    int id PK
    int customerId FK
    int restaurantId FK
    int courierId FK_nullable
    string area
    string status
    int totalSantim
  }
  ORDER_LINE {
    int dishId FK
    int quantity
    int unitPriceSantim
  }
  SUPPORT_MESSAGE {
    int id PK
    int customerId FK
    int orderId FK_nullable
    string text
    string triageStatus
    string urgency nullable
  }
```

### Domain Invariants
1. Unique user email (case-insensitive check) — enforced in [auth.service.ts](src/auth/auth.service.ts) and [users.service.ts](src/users/users.service.ts).
2. Mass-assignment rejection on DTOs (`whitelist: true`, `forbidNonWhitelisted: true`) — enforced globally in [app.setup.ts](src/app.setup.ts).
3. Server-side `totalSantim` calculation from authoritative menu prices — enforced in [orders.service.ts](src/orders/orders.service.ts).
4. Single-restaurant rule per order (`lines` cannot span multiple restaurants) — enforced in [orders.service.ts](src/orders/orders.service.ts).
5. Stealth `404` for unauthorized `Order` reads/actions — enforced in [order-policy.guard.ts](src/common/guards/order-policy.guard.ts) and [order.policy.ts](src/common/policies/order.policy.ts).
6. Immutable `unitPriceSantim` captured on `OrderLine` at order creation — **UNENFORCED** (current `OrderLine` omits `unitPriceSantim` and `Order` still carries float `dishes[].price` / `total`; target: Day 72).
7. Dish availability (`available: boolean`) enforced at order creation — **UNENFORCED** (`Dish` currently lacks `available`; target: Day 72/73).
8. Stealth `404` vs `403` consistency on dish mutation — **UNENFORCED** (`dish-policy.guard.ts` currently returns `403` on stranger dishes instead of documented stealth `404` or policy alignment; reviewed Day 73).

### Order Status Machine (6 Transitions)
| From | To | Permitted Actors | Side Effects |
|---|---|---|---|
| `PENDING` | `PREPARING` | `restaurant` (owner), `staff` | Emits `order.status.changed`, pushes WS, queues job |
| `PENDING` | `CANCELLED` | `customer` (owner via cancel), `restaurant` (owner), `staff` | Emits `order.status.changed`, pushes WS, queues job |
| `PREPARING` | `ON_THE_WAY` | `restaurant` (owner), `staff` | Emits `order.status.changed`, pushes WS, queues job |
| `PREPARING` | `CANCELLED` | `restaurant` (owner), `staff` | Emits `order.status.changed`, pushes WS, queues job |
| `ON_THE_WAY` | `DELIVERED` | `courier` (assigned), `staff` | Emits `order.status.changed`, pushes WS, queues job |
| `ON_THE_WAY` | `CANCELLED` | `staff` | Emits `order.status.changed`, pushes WS, queues job |

`DELIVERED` and `CANCELLED` are terminal states (`409 Conflict` on any outbound transition).

### Entity -> Module 5 Table -> Response DTO Mappings
| Entity | Module 5 Table (`PostgreSQL`) | Response DTO (`Public / API`) | Hidden / Stripped Fields |
|---|---|---|---|
| `User` | `users` | `UserDto` (`id, email, roles, restaurantId?`) | `passwordHash`, `refreshHash` |
| `Order` | `orders` + `order_lines` | `OrderResponseDto` (`id, customerId, restaurantId, courierId?, customerName, area, status, totalSantim, lines`) | Raw phone PII in logs |
| `Restaurant` | `restaurants` | `RestaurantView` (`id, name, area, isOpen, imageUrl, thumbUrl`) | `imageKey`, `thumbKey`, `imageOriginalName` |
| `Dish` | `dishes` | `DishView` (`id, restaurantId, name, priceSantim, available, imageUrl, thumbUrl`) | `imageKey`, `thumbKey`, `imageOriginalName` |

---

## 3 API contract

All routes sit under `/api/v1` (except `/docs` and `/live-client/` in non-production).

| Route | Method | Auth | Success | Refuses with |
|---|---|---|---|---|
| `/api/v1/health` | `GET` | `@Public` | `200 { ok: true }` | `—` |
| `/api/v1/auth/register` | `POST` | `@Public` (3/1h) | `201 UserDto` | `400`, `409`, `429` |
| `/api/v1/auth/login` | `POST` | `@Public` (5/15m) | `200 TokenPairDto` | `400`, `401`, `429` |
| `/api/v1/auth/refresh` | `POST` | `@Public` (10/15m) | `200 TokenPairDto` | `400`, `401`, `429` |
| `/api/v1/auth/me` | `GET` | Bearer JWT | `200 AuthUser` | `401` |
| `/api/v1/auth/logout` | `POST` | Bearer JWT | `204` | `401` |
| `/api/v1/restaurants` | `GET` | `@Public` (600/m) | `200 RestaurantView[]` *(target: Page)* | `429` |
| `/api/v1/restaurants/:id` | `GET` | `@Public` | `200 RestaurantView` | `400`, `404` |
| `/api/v1/restaurants/:id/dishes` | `GET` | `@Public` | `200 Dish[]` *(currently stub)* | `400`, `404` |
| `/api/v1/restaurants/:id/image` | `POST` | `restaurant` (own) / `staff` | `201 StoredImageResult` | `401`, `403`, `404`, `413`, `422` |
| `/api/v1/dishes` | `GET` | `@Public` | `200 DishView[]` *(target: Page)* | `—` |
| `/api/v1/dishes/:id` | `GET` | `@Public` | `200 DishView` | `400`, `404` |
| `/api/v1/dishes/:id` | `PATCH` | `restaurant` (own) / `staff` | `200 DishView` | `400`, `401`, `403`, `404` |
| `/api/v1/dishes/:id/image` | `POST` | `restaurant` (own) / `staff` | `201 StoredImageResult` | `401`, `403`, `404`, `413`, `422` |
| `/api/v1/dishes/:id/description/draft` | `POST` | `restaurant` (own) / `staff` | `201 DishDescriptionDraft` | `401`, `403`, `404` |
| `/api/v1/orders` | `GET` | `customer`, `courier`, `restaurant`, `staff` | `200 Order[]` *(scoped, target: Page)* | `400`, `401`, `403` |
| `/api/v1/orders/slow` | `GET` | Bearer JWT | `200` (if slow allowed) | `401`, `408`/`409` timeout |
| `/api/v1/orders/staff-only` | `GET` | `staff` | `200` | `401`, `403` |
| `/api/v1/orders/:id` | `GET` | `customer` (own), `courier` (assigned), `restaurant` (own), `staff` | `200 Order` | `401`, `404` |
| `/api/v1/orders` | `POST` | `customer`, `staff` | `201 Order` + `Location` | `400`, `401`, `403` |
| `/api/v1/orders/:id/cancel` | `POST` | `customer` (own), `staff` | `204` | `401`, `403`, `404`, `409` |
| `/api/v1/orders/:id/status` | `PATCH` | `courier` (assigned), `restaurant` (own), `staff` | `200 Order` | `400`, `401`, `403`, `404`, `409` |
| `/api/v1/orders/:id` | `DELETE` | `staff` | `204` | `401`, `403`, `404` |
| `/api/v1/support-messages` | `POST` | Any authenticated role | `201 SupportMessageRecord` | `400`, `401` |
| `/api/v1/support-messages/:id` | `GET` | `customer` (own), `staff` | `200 SupportMessageRecord` | `401`, `404` |
| `/api/v1/reports/blocking` | `GET` | `staff` | `200` CPU timing summary | `401`, `403` |
| `/api/v1/reports/csv-worker` | `GET` | `staff` | `200` Worker CSV summary | `401`, `403` |
| `/api/v1/reports/loop-lag` | `GET` | `staff` | `200` Histogram metrics | `401`, `403` |
| `/api/v1/maintenance/sweep-orphans` | `POST` | `staff` | `201 { id }` | `401`, `403` |

*(Standardization audit vs [docs/api-standard.md](docs/api-standard.md): 29 mounted handlers total; collection routes omit `Page<T>` wrapper today; `GET /restaurants/:id/dishes` still serves a placeholder object.)*

---

## 4 Architecture

```text
+-----------------------------------------------------------------------+
|  1. Transport Layer: HTTP Controllers (v1/*) & WS Gateways (/orders)  |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
|  2. Request Pipeline: RequestId, PinoLogger, Throttler, JwtAuthGuard, |
|     RolesGuard, PolicyGuards, ValidationPipe, TimeoutInterceptor,     |
|     AllExceptionsFilter                                               |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
|  3. Domain Layer: OrdersService, DishesService, RestaurantsService,   |
|     UsersService, SupportService, AuthService, OrderPolicy, DishPolicy|
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
|  4. Ports & Adapters: STORAGE (Local), MAILER (Console/SMTP),         |
|     AI_SERVICE (Fake/OpenAI), NOTIFICATIONS_QUEUE (InMemory/BullMQ),  |
|     Worker Threads (csv.worker.mjs)                                   |
+-----------------------------------------------------------------------+
```

Full 14-module dependency graph and file inventory are documented in [docs/architecture.md](docs/architecture.md).

---

## 5 Cross-cutting concerns

- **Authentication:** `argon2id` passwords, HS256 15m JWT access tokens, and rotated 7d hashed refresh tokens (`JwtAuthGuard` default-deny).
- **Authorisation:** Coarse `@Roles(...)` via `RolesGuard` plus fine ownership/state rules via `OrderPolicy` and `DishPolicy`.
- **Validation:** Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) + magic-byte file pipe (`RequiredImageFilePipe`).
- **Errors:** Uniform 5-field JSON `{ statusCode, message, path, timestamp, requestId }` emitted by `AllExceptionsFilter` without stack traces.
- **Logging:** Structured JSON via `nestjs-pino` (`x-request-id` correlation) redacting tokens, passwords, and phone numbers.
- **Configuration:** Single validated Joi + `@nestjs/config` schema in `ConfigService`; zero `process.env` reads outside `src/common/config.service.ts`.
- **Rate limiting:** Global `HttpThrottlerGuard` (300/min) with tight overrides on `/auth/login` (5/15m) and `/auth/register` (3/1h).
- **Async work:** Off-request queue (`InMemoryQueueService` / BullMQ) with 5 retries + exponential backoff, idempotency keys, and `worker_threads` for CSV work.

**Explicitly absent today:** response caching (`CacheModule`), Prometheus/OpenTelemetry metrics or distributed tracing, and deep dependency readiness checks on `/api/v1/health`.

---

## 6 Decisions

- **D1 — Integer `*Santim` money representation**
  - **Context:** Floating-point birr values risk rounding drift across order totals and menu updates.
  - **Decision:** Store and compute all menu prices and order totals strictly as integer `*Santim`.
  - **Consequence:** Eliminates rounding bugs inside business math; legacy decimal fields on `Order` must be removed (Day 72), and display conversion happens only at edge templates.
  - **Status:** Accepted (remediation in Day 72).

- **D2 — Stealth `404` on stranger single-resource reads**
  - **Context:** Returning `403 Forbidden` on missing vs stranger order IDs leaks existence to enumerators.
  - **Decision:** `OrderPolicyGuard` logs the true `403` and returns `404 Order <id> not found`, byte-identical to missing rows.
  - **Consequence:** Prevents IDOR enumeration on `/orders/:id`; callers with read rights still receive `403` for disallowed state actions.
  - **Status:** Accepted.

- **D3 — Persistence hidden behind module service & port boundaries**
  - **Context:** Module 4 uses in-memory seeds before introducing PostgreSQL/Prisma in Module 5.
  - **Decision:** Keep storage, mail, AI, queue, and domain data access isolated inside injectable services and Symbol tokens.
  - **Consequence:** Controllers, policies, and E2E tests do not need rewrites when Module 5 swaps in-memory arrays for PostgreSQL.
  - **Status:** Accepted.

- **D4 — Retried async notifications over request-path sends**
  - **Context:** Transient SMTP or push failures must neither block `POST /orders` nor silently drop confirmations.
  - **Decision:** Enqueue notification jobs with deterministic `jobId`s, 5 retries, and exponential backoff off the HTTP path.
  - **Consequence:** Fast `201` responses and duplicate protection via `processedIdempotencyKeys`; requires Redis in multi-instance production.
  - **Status:** Accepted.

- **D5 — Defer live payment gateway to post-Module 4**
  - **Context:** Real TeleBirr/Chapa callbacks require signed webhooks, reconciliation ledgers, and sandbox merchant keys.
  - **Decision:** Keep payment gateway integration out of Module 4 scope and model orders without payment capture state.
  - **Consequence:** Simpler order state machine for capstone completion; payment authorization state must be inserted ahead of `PREPARING` later.
  - **Status:** Accepted.

- **D6 — Retrospective: Pagination and data-driven transitions upfront**
  - **Context:** Retrofitting `Page<T>` envelopes and declarative state transition tables after Day 70 creates avoidable Postman churn.
  - **Decision:** Future modules will adopt `{ items, total, page, pageSize }` and explicit `TRANSITIONS` maps from the initial CRUD slice.
  - **Consequence:** Avoids breaking client/test contracts halfway through a build; accepted as immediate Day 72 cleanup.
  - **Status:** Accepted (lesson learned).

---

## 7 Known divergences

| # | Date | Divergence Observed in Current Code | Impacted Files | Scheduled Fix |
|---|---|---|---|---|
| 1 | 2026-12-15 | `GET /api/v1/restaurants/:id/dishes` returns a hardcoded 2-dish object instead of querying `DishesService` and paginating | `src/restaurants/restaurants.service.ts` | Day 72 |
| 2 | 2026-12-15 | Collection endpoints (`GET /restaurants`, `GET /dishes`, `GET /orders`) return bare arrays instead of `Page<T>` (`{ items, total, page, pageSize }`) | `restaurants`, `dishes`, `orders` controllers & services | Day 72 |
| 3 | 2026-12-15 | `Order` and `ORDER_SEED` carry decimal `price`/`total` fields; `OrderLine` does not capture immutable `unitPriceSantim`; `Dish` lacks `available` flag | `src/orders/order.types.ts`, `orders.service.ts`, `orders.seed.ts`, `src/dishes/dish.types.ts` | Day 72 |
| 4 | 2026-12-15 | `OrdersService.updateStatus` uses inline conditionals and an incomplete 5-entry `allowed` map (omits `ON_THE_WAY -> CANCELLED` by `staff`) without a 25-pair transition matrix spec | `src/orders/orders.service.ts`, `src/common/policies/order.policy.ts` | Day 72 |
| 5 | 2026-12-15 | Domain events (`order.status.changed`, `dish.updated`) are not cleanly routed to a dedicated `NotificationsListener` and room-targeted `RestaurantsGateway`; 45-cell AuthZ matrix & attacks 11-13 not yet audited | `src/orders/*`, `src/dishes/*`, `src/restaurants/*`, `src/notifications/*` | Day 73 |
| 6 | 2026-12-15 | Swagger DTO response types/examples and `docs:export` script are incomplete, and queued jobs do not carry `reqId` for single-ID HTTP-to-worker log correlation | `src/**/*.dto.ts`, `src/main.ts`, `src/queue/*`, `package.json` | Day 74 |
