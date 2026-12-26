# Addis Eats API — Module 4 (Days 60–65) API Documentation & Test Report

**Version:** `1.0` (`URI Versioning: /api/v1`)  
**Stack:** Node.js v22, NestJS 12, TypeScript 6, Pino (`nestjs-pino`), Swagger / OpenAPI 3.0, Passport JWT, Argon2 (`argon2id`), Helmet, `@nestjs/throttler`, Multer, `file-type`, `sharp`, Nodemailer, Handlebars  
**Scope:** Complete API documentation, test cases, and live screenshot evidence covering **Day 60** through **Day 65** (in-class exercises and verification).

---

## 1. Executive Summary & Architecture Overview

Across Days 60–65, the Addis Eats API adds structured observability and OpenAPI documentation, replaces API-key auth with JWT authentication, enforces role and resource-level policies, hardens HTTP security and rate limiting, validates and re-encodes uploaded images, and sends non-blocking transactional order confirmation emails:

| Day | Module Focus | Key Deliverables Implemented | Project Folder |
|---|---|---|---|
| **Day 60** | Logging & API Documentation | `nestjs-pino` structured JSON logs, `RequestIdMiddleware` (`x-request-id` echoed on every response and log line), redaction of `authorization`/`password`/`phone`/tokens, `TimeoutInterceptor` (`5s` → `408`), Swagger UI (`/docs`) + exported `openapi.json` (`EXPORT_OPENAPI=true`) | [Day 60](../../Day%2060/addis-eats-api) |
| **Day 61** | Authentication — JWT | `UsersModule` + `UserRepository`, `argon2id` password hashing, `AuthModule` (`/register`, `/login`, `/refresh`, `/me`, `/logout`), HS256-pinned `JwtStrategy`, global `JwtAuthGuard` + `@Public()`, deleted `ApiKeyGuard`, Swagger `addBearerAuth()` | [Day 61](../../Day%2061/addis-eats-api) |
| **Day 62** | Authorization & Protected Routes | Four roles (`customer`, `courier`, `restaurant`, `staff`), `RolesGuard` after `JwtAuthGuard`, `OrderPolicy` + `OrderPolicyGuard` (`@CheckPolicy`, `@CurrentOrder`), `DishPolicy` + `DishPolicyGuard`, service-level `GET /orders` filtering, `403`/`404` contract in [api-standard.md](../../Day%2062/addis-eats-api/docs/api-standard.md), `order.policy.spec.ts` | [Day 62](../../Day%2062/addis-eats-api) |
| **Day 63** | API Security | `helmet()` security headers, config-driven `CORS_ORIGINS` allow-list, `@nestjs/throttler` (`ThrottlerGuard` first, `300/min` global, strict auth limits, `@SkipThrottle()` on `/health`, `600/min` on `GET /restaurants`, `Retry-After` on `429`), `100kb` JSON body limit (`413`), [SECURITY.md](../../Day%2063/addis-eats-api/SECURITY.md) & `starter/attack.sh` | [Day 63](../../Day%2063/addis-eats-api) |
| **Day 64** | File Uploads & Image Pipeline | `POST /restaurants/:id/image` & `POST /dishes/:id/image`, policy guards before Multer, 2 MB cap (`413`), `RequiredImageFilePipe` + `fileTypeFromBuffer` (`422`), `sharp` `1200×800` WebP + `320×240` thumb (EXIF stripped), `StorageService` (`LocalStorageService` + path-escape check), orphan cleanup & rollback | [Day 64](../../Day%2064/addis-eats-api) |
| **Day 65** | Email & Notifications | `MailerService` (`ConsoleMailerService`, `SmtpMailerService`, `BrokenMailerService`), `NotificationsService` off request path with `.catch()`, idempotency key `order-confirmed:<orderId>`, Handlebars HTML + plain-text templates + `formatEtb`, email masking (`alm***@example.et`), `tmp/` in `.gitignore` | [Day 65](../addis-eats-api) |

---

## 2. Environment & Seeded Test Accounts

### 2.1 Configuration Variables ([.env.example](../addis-eats-api/.env.example))
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Separate HS256 secrets loaded via `ConfigService.getOrThrow()` (never defaulted in source; `.env` is git-ignored).
- `CORS_ORIGINS`: Comma-separated explicit origins (default: `https://addiseats.et,https://kitchen.addiseats.et`).
- `UPLOAD_DIR`: Local upload root served at `/static` (default: `./uploads`).
- `APP_URL`, `MAIL_TMP_DIR`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.
- `EXPORT_OPENAPI`: Set to `true` only when regenerating `openapi.json`.
- `PORT=3000`, `LOG_LEVEL=info`, `NODE_ENV=development`.

### 2.2 Seeded Users ([users.seed.ts](../addis-eats-api/src/users/users.seed.ts))
All seeded accounts use password `password123` (hashed at startup with `argon2id`):

| ID | Email | Roles | `restaurantId` | Purpose |
|---|---|---|---|---|
| `1` | `almaz@example.et` | `["customer"]` | `—` | Primary customer (owns Orders `1`, `3`) |
| `2` | `dawit@example.et` | `["customer"]` | `—` | Second customer for BOLA isolation (owns Orders `2`, `4`) |
| `3` | `courier@addiseats.et` | `["courier"]` | `—` | Assigned courier for Orders `1`–`4` |
| `4` | `restaurant@addiseats.et` | `["restaurant"]` | `1` | Manages Restaurant `1` (*Habesha 2000*) and Dishes `1`, `2` |
| `5` | `staff@addiseats.et` | `["staff"]` | `—` | Addis Eats staff (bypasses resource ownership) |

---

## 3. Complete API Endpoint Reference (`/api/v1`)

- **Base URL:** `http://localhost:3000/api/v1` (live test run executed on `http://localhost:3095/api/v1`)
- **Swagger UI:** `http://localhost:3000/docs` (disabled when `NODE_ENV=production`)
- **OpenAPI Spec:** [openapi.json](../addis-eats-api/openapi.json) (`19` paths, OpenAPI `3.0.0`, `bearerAuth` scheme)
- **Standard Error Shape (Day 58–60):** `{ statusCode, message, path, timestamp, requestId }`

### 3.1 Observability & Documentation
| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/docs` | Public (non-prod only) | Interactive Swagger UI; returns `404` when `NODE_ENV=production` |
| `GET` | `/docs-json` | Public (non-prod only) | Live OpenAPI `3.0.0` specification (`bearer` security scheme, all summaries present, `408` on `/orders/slow`) |

### 3.2 Authentication (`/api/v1/auth`)
| Method | Path | Auth | Rate Limit | Request Body / Headers | Responses |
|---|---|---|---|---|---|
| `POST` | `/auth/register` | `@Public()` | `3 / 1h` | `{ email, password (min 8) }` | `201 UserDto` (no hash), `400` validation/extra fields, `409` duplicate email, `429` |
| `POST` | `/auth/login` | `@Public()` | `5 / 15m` | `{ email, password }` | `200 { accessToken, refreshToken }`, `401 "Invalid credentials"`, `429` + `Retry-After` |
| `POST` | `/auth/refresh` | `@Public()` | `10 / 15m` | `{ refreshToken }` | `200 { accessToken, refreshToken }` (rotated), `401 "Invalid refresh token"` |
| `GET` | `/auth/me` | Bearer JWT | Global `300 / 1m` | `Authorization: Bearer <token>` | `200 { id, email, roles, restaurantId? }`, `401` |
| `POST` | `/auth/logout` | Bearer JWT | Global `300 / 1m` | `Authorization: Bearer <token>` | `204 No Content` (clears stored `refreshHash`), `401` |

### 3.3 Health (`/api/v1/health`)
| Method | Path | Auth | Rate Limit | Responses |
|---|---|---|---|---|
| `GET` | `/health` | `@Public()` | `@SkipThrottle()` | `200 { ok: true }` + Helmet headers |

### 3.4 Restaurants (`/api/v1/restaurants`)
| Method | Path | Auth & Policy | Rate Limit | Request | Responses |
|---|---|---|---|---|---|
| `GET` | `/restaurants` | `@Public()` | `600 / 1m` | `—` | `200 RestaurantView[]` (`imageUrl`, `thumbUrl` built via `StorageService.urlFor`) |
| `GET` | `/restaurants/:id` | `@Public()` | `300 / 1m` | Path `id: int` | `200 RestaurantView`, `404` |
| `GET` | `/restaurants/:id/dishes` | `@Public()` | `300 / 1m` | Path `id: int` | `200` restaurant menu, `404` |
| `POST` | `/restaurants/:id/image` | `@Roles('restaurant', 'staff')` + `RestaurantPolicy('manage')` | `300 / 1m` | `multipart/form-data` field `file` (max 2 MB, JPEG/PNG/WebP) | `201 StoredImageResult` (WebP full + thumb), `400` missing/wrong field, `401`, `403`, `404`, `413` >2 MB, `422` invalid magic bytes |

### 3.5 Dishes (`/api/v1/dishes`)
| Method | Path | Auth & Policy | Rate Limit | Request | Responses |
|---|---|---|---|---|---|
| `GET` | `/dishes` | `@Public()` | `300 / 1m` | Optional `?restaurantId=` | `200 DishView[]` |
| `GET` | `/dishes/:id` | `@Public()` | `300 / 1m` | Path `id: int` | `200 DishView`, `404` |
| `PATCH` | `/dishes/:id` | `@Roles('restaurant', 'staff')` + `DishPolicy('edit')` | `300 / 1m` | `{ name?, priceSantim? }` | `200 DishView`, `400`, `401`, `403`, `404` |
| `POST` | `/dishes/:id/image` | `@Roles('restaurant', 'staff')` + `DishPolicy('manage')` | `300 / 1m` | `multipart/form-data` field `file` (max 2 MB) | `201 StoredImageResult`, `400`, `401`, `403`, `404`, `413`, `422` |

### 3.6 Orders (`/api/v1/orders`)
| Method | Path | Auth & Policy | Responses |
|---|---|---|---|
| `GET` | `/orders` | `@Roles('customer', 'courier', 'restaurant', 'staff')` + service filter | `200 Order[]` scoped to `req.user` (optional `?area=`) |
| `GET` | `/orders/slow` | Bearer JWT | `408 Request Timeout` (after 5s `TimeoutInterceptor`) |
| `GET` | `/orders/staff-only` | `@Roles('staff')` | `200 { message: "Staff access granted" }`, `403` |
| `GET` | `/orders/:id` | `@Roles('customer', 'courier', 'restaurant', 'staff')` + `OrderPolicy('read')` | `200 Order`, `404` (for missing OR unauthorized caller) |
| `POST` | `/orders` | `@Roles('customer', 'staff')` | `201 Order` + `Location` header; triggers async email confirmation off request path |
| `POST` | `/orders/:id/cancel` | `@Roles('customer', 'staff')` + `OrderPolicy('cancel')` | `204 No Content` (only owner while `PENDING`, or staff), `403`, `404` |
| `PATCH` | `/orders/:id/status` | `@Roles('courier', 'restaurant', 'staff')` + `OrderPolicy('updateStatus')` | `200 Order` (courier restricted to `ON_THE_WAY -> DELIVERED`), `403`, `404`, `409` |
| `DELETE` | `/orders/:id` | `@Roles('staff')` | `204 No Content`, `403`, `404` |

---

## 4. Security, Logging, Authorization & Notification Contracts

### 4.1 Logging & Correlation (Day 60)
- `RequestIdMiddleware` preserves an incoming `x-request-id` header or generates a UUID, echoes it on the response header, and binds `requestId` to every Pino log line.
- Sensitive fields (`req.headers.authorization`, `req.body.password`, `req.body.refreshToken`, `passwordHash`, `refreshHash`, `accessToken`, `phone`, `teleBirrPhone`) are censored to `[redacted]`.
- `phone` is **not** copied into Pino `customProps`, and mail logs mask recipient addresses (`alm***@example.et`).

### 4.2 403 vs 404 Contract (Day 62)
- **`404 Not Found`** is returned whenever a caller targets a resource they have no right to view (e.g., Customer A accessing Customer B's order). The body (`Order <id> not found`) matches a non-existent ID to prevent enumeration, while the guard logs the denied `403` attempt server-side.
- **`403 Forbidden`** is returned for role failures (`Insufficient role`) or forbidden actions on a resource the caller *can* legitimately see (e.g., cancelling own `ON_THE_WAY` order, or a courier attempting `CANCELLED`).

### 4.3 Guard & Pipeline Execution Order (Days 63–64)
1. `RequestIdMiddleware` assigns/echoes `x-request-id`.
2. `ThrottlerGuard` (`APP_GUARD` #1) stops floods before JWT verification.
3. `JwtAuthGuard` (`APP_GUARD` #2) verifies HS256 JWT unless `@Public()`.
4. `RolesGuard` (`APP_GUARD` #3) checks `@Roles(...)`.
5. Route policy guard (`OrderPolicyGuard` / `DishPolicyGuard` / `RestaurantPolicyGuard`) runs **before** `FileInterceptor` so unauthorized uploads are rejected before reading bytes.
6. `FileInterceptor` (2 MB Multer cap) → `RequiredImageFilePipe` → `ImagePipelineService` (`fileTypeFromBuffer` + `sharp` WebP resize/EXIF strip) → `StorageService` (UUID key + path-escape check + rollback/cleanup).

### 4.4 Transactional Notification Channel Matrix (Day 65)
| Notification | Urgency | Channel | Idempotency Key | Rationale |
|---|---|---|---|---|
| Order confirmed | Low | Email + in-app | `order-confirmed:<orderId>` | Receipt to keep; non-blocking via `.catch()` |
| Order status changed | Medium | In-app (live) | `order-status:<orderId>:<status>` | User is actively watching status |
| Rider is outside | High | SMS | `rider-outside:<orderId>` | Immediate action; reaches feature phones |
| Restaurant: new order | High | In-app + sound | `restaurant-new:<orderId>` | Kitchen tablet is always on |
| Payment failed | High | SMS + email | `payment-failed:<orderId>` | Financial record + immediate action |
| Password reset | Immediate | Email only | None (new per request) | Must reach verified inbox |

---

## 5. Live Postman / Newman Test Run Summary

> **Note on Postman Execution:** Postman Desktop is not installed in this Windows environment, so the Postman Collection v2.1 ([Addis_Eats_Module4_Day60_65.postman_collection.json](./postman/Addis_Eats_Module4_Day60_65.postman_collection.json)) and Environment ([Addis_Eats_Local.postman_environment.json](./postman/Addis_Eats_Local.postman_environment.json)) were executed directly against the live compiled Day 65 server (`http://localhost:3095`) using Postman's official CLI runner (**Newman** + `newman-reporter-htmlextra`). All screenshots below were captured directly from the live running API, Swagger UI, Pino JSON logs, Newman HTML report, captured request/response assertions, and rendered email files.

- **Executed Requests:** `43 / 43` passed (`0` failed)
- **Executed Assertions (`pm.test`):** `65 / 65` passed (`0` failed)
- **Total Run Duration:** `9.8s` (includes the real 5-second timeout test on `TC-11`; avg `156ms`, min `2ms`, max `5019ms`)
- **Full Newman HTML Report:** [newman-report.html](./postman/newman-report.html)
- **Raw Newman JSON Results:** [newman-results.json](./postman/newman-results.json)

### 5.1 Complete Test Case Matrix (`TC-01` to `TC-43`)

| ID | Day | Method & Path | Expected | Actual | Time | Assertions |
|---|---|---|---|---|---|---|
| `TC-01` | 60 | `GET /docs-json` | `200` OpenAPI `3.0` + `bearer` + `408` on `/orders/slow` | `200 OK` | `45ms` | Pass (3/3) |
| `TC-02` | 60 | `GET /api/v1/restaurants` (`x-request-id: day60-req-001`) | `200` + header echoed | `200 OK` | `23ms` | Pass (3/3) |
| `TC-03` | 61 | `GET /api/v1/orders` (no token) | `401` + 5-field error | `401 Unauthorized` | `12ms` | Pass (2/2) |
| `TC-04` | 61 | `POST /api/v1/auth/register` (new customer) | `201` `UserDto` (no hash) | `201 Created` | `312ms` | Pass (2/2) |
| `TC-05` | 61 | `POST /api/v1/auth/register` (duplicate email) | `409 Conflict` | `409 Conflict` | `9ms` | Pass (1/1) |
| `TC-06` | 61 | `POST /api/v1/auth/login` (Almaz) | `200` + `accessToken` & `refreshToken` | `200 OK` | `151ms` | Pass (2/2) |
| `TC-07` | 61 | `GET /api/v1/auth/me` (Almaz Bearer) | `200` `{ id: 1, email, roles }` | `200 OK` | `8ms` | Pass (2/2) |
| `TC-08` | 61 | `GET /api/v1/orders` (tampered JWT payload) | `401 Unauthorized` | `401 Unauthorized` | `7ms` | Pass (1/1) |
| `TC-09` | 61 | `POST /api/v1/auth/refresh` (valid refresh) | `200` rotated pair | `200 OK` | `149ms` | Pass (1/1) |
| `TC-10` | 61 | `POST /api/v1/auth/refresh` (reused old token) | `401 Invalid refresh token` | `401 Unauthorized` | `72ms` | Pass (1/1) |
| `TC-11` | 60 | `GET /api/v1/orders/slow` (`x-request-id: day60-timeout-001`) | `408` + `requestId` echoed | `408 Request Timeout` | `5019ms` | Pass (2/2) |
| `TC-12` | 62 | `POST /api/v1/auth/login` (Courier) | `200` token | `200 OK` | `147ms` | Pass (1/1) |
| `TC-13` | 62 | `POST /api/v1/auth/login` (Restaurant) | `200` token | `200 OK` | `146ms` | Pass (1/1) |
| `TC-14` | 62 | `POST /api/v1/auth/login` (Staff) | `200` token | `200 OK` | `126ms` | Pass (1/1) |
| `TC-15` | 62 | `GET /api/v1/orders` (Almaz) | `200` only 2 own orders | `200 OK` | `8ms` | Pass (2/2) |
| `TC-16` | 62 | `GET /api/v1/orders` (Staff) | `200` all 4 seeded orders | `200 OK` | `6ms` | Pass (2/2) |
| `TC-17` | 62 | `GET /api/v1/orders/1` (Almaz own) | `200 OK` | `200 OK` | `11ms` | Pass (1/1) |
| `TC-18` | 62 | `GET /api/v1/orders/2` (Almaz → Dawit's order) | `404` (`Order 2 not found`) | `404 Not Found` | `11ms` | Pass (2/2) |
| `TC-19` | 62 | `GET /api/v1/orders/9999` (missing) | `404` | `404 Not Found` | `5ms` | Pass (1/1) |
| `TC-20` | 62 | `POST /api/v1/orders/1/cancel` (Almaz `PENDING`) | `204 No Content` | `204 No Content` | `7ms` | Pass (1/1) |
| `TC-21` | 62 | `POST /api/v1/orders/3/cancel` (Almaz `ON_THE_WAY`) | `403 Forbidden` | `403 Forbidden` | `5ms` | Pass (1/1) |
| `TC-22` | 62 | `PATCH /api/v1/orders/3/status` (Courier → `DELIVERED`) | `200` `status: DELIVERED` | `200 OK` | `11ms` | Pass (2/2) |
| `TC-23` | 62 | `PATCH /api/v1/orders/2/status` (Courier → `CANCELLED`) | `403 Forbidden` | `403 Forbidden` | `7ms` | Pass (1/1) |
| `TC-24` | 62 | `PATCH /api/v1/dishes/1` (Restaurant 1 own dish) | `200 OK` | `200 OK` | `7ms` | Pass (1/1) |
| `TC-25` | 62 | `PATCH /api/v1/dishes/3` (Restaurant 1 → Rest 2 dish) | `403 Forbidden` | `403 Forbidden` | `6ms` | Pass (1/1) |
| `TC-26` | 62 | `DELETE /api/v1/orders/4` (Almaz customer) | `403 Forbidden` | `403 Forbidden` | `8ms` | Pass (1/1) |
| `TC-27` | 62 | `DELETE /api/v1/orders/4` (Staff) | `204 No Content` | `204 No Content` | `5ms` | Pass (1/1) |
| `TC-28` | 64 | `POST /api/v1/restaurants/1/image` (valid JPEG) | `201` UUID WebP full + thumb | `201 Created` | `106ms` | Pass (2/2) |
| `TC-29` | 64 | `POST /api/v1/dishes/1/image` (valid PNG) | `201` UUID WebP full + thumb | `201 Created` | `90ms` | Pass (1/1) |
| `TC-30` | 64 | `POST /api/v1/restaurants/1/image` (Almaz customer) | `403 Forbidden` | `403 Forbidden` | `7ms` | Pass (1/1) |
| `TC-31` | 64 | `POST /api/v1/restaurants/2/image` (Restaurant 1) | `403 Forbidden` | `403 Forbidden` | `6ms` | Pass (1/1) |
| `TC-32` | 64 | `POST /api/v1/restaurants/1/image` (no file) | `400 Bad Request` | `400 Bad Request` | `13ms` | Pass (1/1) |
| `TC-33` | 64 | `POST /api/v1/restaurants/1/image` (`shell.php.jpg`) | `422 Unprocessable Entity` | `422 Unprocessable Entity` | `8ms` | Pass (1/1) |
| `TC-34` | 64 | `POST /api/v1/restaurants/1/image` (`huge-3mb.jpg`) | `413 Payload Too Large` | `413 Payload Too Large` | `23ms` | Pass (1/1) |
| `TC-35` | 64 | `GET /api/v1/restaurants/1` | `200` with `imageUrl` & `thumbUrl` | `200 OK` | `5ms` | Pass (2/2) |
| `TC-36` | 65 | `POST /api/v1/orders` (Almaz places order) | `201` + `Location` + `60000` santim + async email | `201 Created` | `50ms` | Pass (3/3) |
| `TC-37` | 65 | `GET /api/v1/orders` (Almaz) | `200` now 3 orders | `200 OK` | `5ms` | Pass (2/2) |
| `TC-38` | 63 | `GET /api/v1/health` | `200 { ok: true }` + Helmet headers | `200 OK` | `3ms` | Pass (2/2) |
| `TC-39` | 63 | `OPTIONS /api/v1/orders` (`https://addiseats.et`) | `204` + `Allow-Origin` echoed | `204 No Content` | `3ms` | Pass (1/1) |
| `TC-40` | 63 | `OPTIONS /api/v1/orders` (`https://evil.example`) | No `Allow-Origin` header | `204 No Content` | `2ms` | Pass (1/1) |
| `TC-41` | 63 | `POST /api/v1/auth/register` (`"roles":["staff"]`) | `400` naming `roles` | `400 Bad Request` | `5ms` | Pass (1/1) |
| `TC-42` | 63 | `POST /api/v1/auth/login` (wrong password) | `401 "Invalid credentials"` | `401 Unauthorized` | `63ms` | Pass (2/2) |
| `TC-43` | 63 | `POST /api/v1/auth/login` (6th attempt in 15m) | `429` + `Retry-After` + `requestId` | `429 Too Many Requests` | `4ms` | Pass (3/3) |

---

## 6. Visual Evidence & Real Screenshots (Days 60–65)

### 6.1 Live Swagger UI — Auth, Health & Restaurants (`/docs`)
![Swagger UI Overview](./screenshots/01-swagger-ui-overview.png)

### 6.2 Live Swagger UI — Restaurants, Dishes & Orders (`/docs`)
![Swagger UI Dishes and Orders](./screenshots/02-swagger-ui-orders-and-uploads.png)

### 6.3 Day 60 & 65 Live Pino Structured Logs (Request ID, Redaction & Email Masking)
![Pino Structured Logs Redaction](./screenshots/03-day60-pino-logs-redaction.png)

### 6.4 Postman / Newman HTML Report Summary (`43 / 43` Requests, `65 / 65` Assertions)
![Newman Report Summary](./screenshots/04-newman-report-summary.png)

### 6.5 Days 60–61 Test Results: OpenAPI, Request ID, JWT Auth & Timeout (`TC-01` to `TC-11`)
![Newman Days 60-61](./screenshots/05-newman-day60-61-auth.png)

### 6.6 Day 62 Test Results (Part 1): Roles, Scoping & `404` Isolation (`TC-12` to `TC-19`)
![Newman Day 62 Part 1](./screenshots/06-newman-day62-authz-part1.png)

### 6.7 Day 62 Test Results (Part 2): Cancel, Status Transitions, Dishes & Delete (`TC-20` to `TC-27`)
![Newman Day 62 Part 2](./screenshots/07-newman-day62-authz-part2.png)

### 6.8 Day 64 Test Results: File Uploads, Magic-Byte `422` & Size `413` (`TC-28` to `TC-35`)
![Newman Day 64 Uploads](./screenshots/08-newman-day64-uploads.png)

### 6.9 Days 63 & 65 Test Results: Orders, Helmet, CORS, Mass Assignment & `429` (`TC-36` to `TC-43`)
![Newman Days 63 and 65](./screenshots/09-newman-day63-65-security-mail.png)

### 6.10 Day 65 Rendered HTML Order Confirmation Email (`ConsoleMailerService`)
![Rendered Order Confirmation HTML Email](./screenshots/10-order-confirmation-email.png)

### 6.11 Day 65 Plain-Text Order Confirmation Email (`order-confirmed.txt` Parity)
![Rendered Order Confirmation Plain Text Email](./screenshots/11-order-confirmation-email-txt.png)
