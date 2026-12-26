# Security Audit & Findings — Addis Eats API (Day 63)

- **Audit Date:** 2026-12-04 (Day 63)

## OWASP API Security Top 10 Status

| # | Risk | Status | Control in Addis Eats API |
|---|---|---|---|
| API1 | Broken Object Level Authorization | Closed | `OrderPolicy` + `OrderPolicyGuard`, `DishPolicy` + `DishPolicyGuard`, service-level collection filtering, 404 on unauthorized orders |
| API2 | Broken Authentication | Closed | `argon2id` password hashing, single `Invalid credentials` 401 message, HS256-pinned `JwtStrategy`, 15m access + rotated hashed refresh tokens |
| API3 | Broken Object Property Authorization | Closed | Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`), explicit field assignment on create, `UserDto` omits hashes |
| API4 | Unrestricted Resource Consumption | Closed | Global `@nestjs/throttler` (`300/min`), `100kb` Express body-size limit returning `413` |
| API5 | Broken Function Level Authorization | Closed | Global `JwtAuthGuard` + `RolesGuard` (`@Roles(...)`) |
| API6 | Unrestricted Access to Sensitive Business Flows | Closed | Strict per-route `@Throttle` on `/auth/login` (5/15m), `/auth/register` (3/1h), `/auth/refresh` (10/15m) |
| API7 | Server-Side Request Forgery (SSRF) | N/A yet | No outbound HTTP fetching from user-supplied URLs yet |
| API8 | Security Misconfiguration | Closed | `helmet()`, explicit `CORS_ORIGINS` allow-list, `/docs` disabled when `NODE_ENV=production`, no stack traces in `AllExceptionsFilter` |
| API9 | Improper Inventory Management | Closed | Versioned `/api/v1` prefix, generated `openapi.json`, no debug/seed endpoints exposed |
| API10 | Unsafe Consumption of Third-Party APIs | N/A yet | No external API clients called yet |

## Ten-Attack Findings Table

| # | Attack | Expected | Observed Result | Control / Remediation |
|---|---|---|---|---|
| 1 | `GET /orders/1..500` with Almaz token | `404` for every stranger order | `404` (`Order <id> not found`), byte-identical to missing orders | `OrderPolicyGuard` checks `OrderPolicy.can(user, 'read', order)` |
| 2 | `POST /auth/register` with `"roles": ["staff"]` | `400` naming `roles` | `400 Bad Request` (`property roles should not exist`) | `forbidNonWhitelisted: true` + explicit `roles: ['customer']` in `AuthService.register` |
| 3 | Six wrong logins in a row | `429` with `Retry-After` | First 5 return `401`; 6th returns `429 Too Many Requests` with `Retry-After` header and `requestId` | `@Throttle({ default: { ttl: 900_000, limit: 5 } })` on `POST /auth/login` + `AllExceptionsFilter` |
| 4 | 5 MB JSON body | `413` refused | `413 Payload Too Large` in 5-field error shape | `app.useBodyParser('json', { limit: '100kb' })` + `AllExceptionsFilter` |
| 5 | `DELETE /orders/1` as customer | `403` | `403 Forbidden` (`Insufficient role`) | `@Roles('staff')` + `RolesGuard` |
| 6 | `GET /orders` with no `Authorization` header | `401` | `401 Unauthorized` | Global `APP_GUARD` `JwtAuthGuard` |
| 7 | Request with expired or tampered JWT | `401` | `401 Unauthorized` | `JwtStrategy` verifies HS256 signature & `exp` claim |
| 8 | `GET /docs` with `NODE_ENV=production` | `404` | `404 Not Found` | `SwaggerModule.setup` gated by `process.env.NODE_ENV !== 'production'` |
| 9 | `OPTIONS` preflight from `https://evil.example` | Not allowed | No `Access-Control-Allow-Origin` header returned | Explicit `origin: getAllowedOrigins()` from `CORS_ORIGINS` |
| 10 | Unexpected 500 error body | No stack trace | `{ statusCode: 500, message: "Internal server error", path, timestamp, requestId }` | `AllExceptionsFilter` suppresses internal stack traces |

---

# Security Audit & Findings — Addis Eats API (Day 73 Capstone Re-run)

- **Audit Date:** 2026-12-17 (Day 73)
- **Scope:** Full 45-cell AuthZ matrix (`9 routes x 5 roles`) + 13 live attacks (baseline 1–10 + Day 73 attacks 11–13) + targeted `/restaurants` WebSocket isolation check.

## Day 73 Extended Attack Matrix (Attacks 11–13)

| # | Attack | Expected | Observed Result | Control / Remediation |
|---|---|---|---|---|
| 11 | Restaurant #1 sends `PATCH /api/v1/dishes/3` (Yod Abyssinia's dish) | `403` / `404` | `403 Forbidden` (`Restaurant may only modify dishes on its own menu`) | `DishPolicyGuard` (`DishPolicy.can(user, 'edit', dish)`) |
| 12 | Restaurant #1 sends `PATCH /api/v1/dishes/1` with `{"restaurantId": 2}` | `400` | `400 Bad Request` (`property restaurantId should not exist`) | `UpdateDishDto` omits `restaurantId` + global `forbidNonWhitelisted: true` |
| 13 | Enumerate `GET /api/v1/restaurants/1..200/dishes` unauthenticated | `200` / `404`, zero `500`s | IDs `1..4` -> `200 Page<DishView>`, `5..200` -> `404 Restaurant <id> not found`, `0` 500s | `RestaurantsService.findDishes` calls `findRawOne(id)` before querying dishes |

## Summary — Day 73 Matrix & Re-run
- **45-Cell AuthZ Matrix (`scripts/authz-matrix.sh` + `test/day73.e2e-spec.ts`):** `45 / 45` passed (`0` failures across `customer`, `courier`, `restaurant`, `staff`, and unauthenticated callers).
- **13-Attack Re-run (`scripts/attack.sh` + `test/day73.e2e-spec.ts`):** `13 / 13` passed (`0` regressions from Day 63 baseline; attacks 11–13 blocked cleanly).
- **Socket.IO Isolation:** `dish.updated` is emitted strictly to `restaurant:${restaurantId}` on namespace `/restaurants`; unrelated restaurants and customers never receive menu mutation events.

