# Addis Eats API — Module 4 (Days 61–65) API Documentation & Test Report

**Version:** `1.0` (`URI Versioning: /api/v1`)  
**Stack:** Node.js v22, NestJS 12, TypeScript 6, Passport JWT, Argon2 (`argon2id`), Helmet, `@nestjs/throttler`, Multer, `file-type`, `sharp`, Nodemailer, Handlebars, Pino (`nestjs-pino`), Swagger/OpenAPI 3.0  
**Scope:** Cumulative implementation and verification of in-class exercises for **Day 61** through **Day 65**.

---

## 1. Executive Summary & Architecture Overview

Across Days 61–65, the Addis Eats backend evolves from temporary API-key scaffolding into a secured, policy-enforced REST API with authenticated media uploads and asynchronous transactional notifications:

| Day | Module Focus | Key Deliverables Implemented | Project Folder |
|---|---|---|---|
| **Day 61** | Authentication — JWT | `UsersModule` + `UserRepository`, `argon2id` password hashing, `AuthModule` (`/register`, `/login`, `/refresh`, `/me`, `/logout`), HS256-pinned `JwtStrategy`, global `JwtAuthGuard` + `@Public()`, deleted `ApiKeyGuard`, Swagger `addBearerAuth()` | [day 61](file:///c:/Users/Beza/Desktop/starting%20the%20rest/day%2061/addis-eats-api) |
| **Day 62** | Authorization & Protected Routes | Four roles (`customer`, `courier`, `restaurant`, `staff`), `RolesGuard` after `JwtAuthGuard`, `OrderPolicy` + `OrderPolicyGuard` (`@CheckPolicy`, `@CurrentOrder`), `DishPolicy` + `DishPolicyGuard`, service-level `GET /orders` filtering, `403`/`404` contract in [api-standard.md](file:///c:/Users/Beza/Desktop/starting%20the%20rest/day%2062/addis-eats-api/docs/api-standard.md), `order.policy.spec.ts` | [day 62](file:///c:/Users/Beza/Desktop/starting%20the%20rest/day%2062/addis-eats-api) |
| **Day 63** | API Security | `helmet()` security headers, config-driven `CORS_ORIGINS` allow-list, `@nestjs/throttler` (`ThrottlerGuard` first, 300/min global, strict auth limits, `@SkipThrottle()` on `/health`, `Retry-After` on 429), `100kb` JSON body limit (`413`), [SECURITY.md](file:///c:/Users/Beza/Desktop/starting%20the%20rest/day%2063/addis-eats-api/SECURITY.md) & `starter/attack.sh` | [day 63](file:///c:/Users/Beza/Desktop/starting%20the%20rest/day%2063/addis-eats-api) |
| **Day 64** | File Uploads & Image Pipeline | `POST /restaurants/:id/image` & `POST /dishes/:id/image`, `RestaurantPolicyGuard` / `DishPolicyGuard` before Multer, 2 MB cap (`413`), `RequiredImageFilePipe` + `fileTypeFromBuffer` (`422`), `sharp` 1200×800 WebP + 320×240 thumb (EXIF stripped), `StorageService` (`LocalStorageService` + path-escape check), orphan cleanup & rollback | [day 64](file:///c:/Users/Beza/Desktop/starting%20the%20rest/day%2064/addis-eats-api) |
| **Day 65** | Email & Notifications | `MailerService` (`ConsoleMailerService`, `SmtpMailerService`, `BrokenMailerService`), `NotificationsService` off request path with `.catch()`, idempotency key `order-confirmed:<orderId>`, Handlebars HTML + plain-text templates + `formatEtb`, email masking (`alm***@example.et`), `./tmp` in `.gitignore` | [day 65](file:///c:/Users/Beza/Desktop/starting%20the%20rest/day%2065/addis-eats-api) |

---

## 2. Environment & Seeded Test Accounts

### 2.1 Configuration Variables (`.env.example`)
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Separate HS256 secrets loaded via `ConfigService.getOrThrow()` (never defaulted in source, `.env` git-ignored).
- `CORS_ORIGINS`: Comma-separated explicit origins (default: `https://addiseats.et,https://kitchen.addiseats.et`).
- `UPLOAD_DIR`: Local upload root served at `/static` (default: `./uploads`).
- `APP_URL`, `MAIL_TMP_DIR`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.
- `PORT=3000`, `LOG_LEVEL=info`, `NODE_ENV=development`.

### 2.2 Seeded Users (`src/users/users.seed.ts`)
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

- **Base URL:** `http://localhost:3000/api/v1`
- **Swagger UI:** `http://localhost:3000/docs` (disabled when `NODE_ENV=production`)
- **OpenAPI Spec:** [openapi.json](file:///c:/Users/Beza/Desktop/starting%20the%20rest/day%2065/addis-eats-api/openapi.json)
- **Standard Error Shape (Day 58):** `{ statusCode, message, path, timestamp, requestId }`

### 3.1 Authentication (`/api/v1/auth`)

| Method | Path | Auth | Rate Limit | Request Body / Headers | Responses |
|---|---|---|---|---|---|
| `POST` | `/auth/register` | `@Public()` | `3 / 1h` | `{ email, password (min 8) }` | `201 UserDto` (no hash), `400` validation/extra fields, `409` duplicate email, `429` |
| `POST` | `/auth/login` | `@Public()` | `5 / 15m` | `{ email, password }` | `200 { accessToken, refreshToken }`, `401 "Invalid credentials"`, `429` + `Retry-After` |
| `POST` | `/auth/refresh` | `@Public()` | `10 / 15m` | `{ refreshToken }` | `200 { accessToken, refreshToken }` (rotated), `401 "Invalid refresh token"` |
| `GET` | `/auth/me` | Bearer JWT | Global `300 / 1m` | `Authorization: Bearer <token>` | `200 { id, email, roles, restaurantId? }`, `401` |
| `POST` | `/auth/logout` | Bearer JWT | Global `300 / 1m` | `Authorization: Bearer <token>` | `204 No Content` (clears stored `refreshHash`), `401` |

### 3.2 Health (`/api/v1/health`)

| Method | Path | Auth | Rate Limit | Responses |
|---|---|---|---|---|
| `GET` | `/health` | `@Public()` | `@SkipThrottle()` | `200 { ok: true }` |

### 3.3 Restaurants (`/api/v1/restaurants`)

| Method | Path | Auth & Policy | Rate Limit | Request | Responses |
|---|---|---|---|---|---|
| `GET` | `/restaurants` | `@Public()` | `600 / 1m` | `—` | `200 RestaurantView[]` (`imageUrl`, `thumbUrl` built via `StorageService.urlFor`) |
| `GET` | `/restaurants/:id` | `@Public()` | `300 / 1m` | Path `id: int` | `200 RestaurantView`, `404` |
| `GET` | `/restaurants/:id/dishes` | `@Public()` | `300 / 1m` | Path `id: int` | `200` restaurant menu, `404` |
| `POST` | `/restaurants/:id/image` | `@Roles('restaurant', 'staff')` + `RestaurantPolicy('manage')` | `300 / 1m` | `multipart/form-data` field `file` (max 2 MB, JPEG/PNG/WebP) | `201 StoredImageResult` (WebP full + thumb), `400` missing/wrong field, `401`, `403`, `404`, `413` >2 MB, `422` invalid magic bytes |

### 3.4 Dishes (`/api/v1/dishes`)

| Method | Path | Auth & Policy | Rate Limit | Request | Responses |
|---|---|---|---|---|---|
| `GET` | `/dishes` | `@Public()` | `300 / 1m` | Optional `?restaurantId=` | `200 DishView[]` |
| `GET` | `/dishes/:id` | `@Public()` | `300 / 1m` | Path `id: int` | `200 DishView`, `404` |
| `PATCH` | `/dishes/:id` | `@Roles('restaurant', 'staff')` + `DishPolicy('edit')` | `300 / 1m` | `{ name?, priceSantim? }` | `200 DishView`, `400`, `401`, `403`, `404` |
| `POST` | `/dishes/:id/image` | `@Roles('restaurant', 'staff')` + `DishPolicy('manage')` | `300 / 1m` | `multipart/form-data` field `file` (max 2 MB) | `201 StoredImageResult`, `400`, `401`, `403`, `404`, `413`, `422` |

### 3.5 Orders (`/api/v1/orders`)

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

## 4. Security, Authorization & Notification Contracts

### 4.1 403 vs 404 Contract (Day 62)
- **`404 Not Found`** is returned whenever a caller requests or targets a resource they have no right to view (e.g., Customer A accessing Customer B's order). The body (`Order <id> not found`) is identical to a non-existent ID to prevent order enumeration, while the guard logs the denied access server-side.
- **`403 Forbidden`** is returned for role failures (`Insufficient role`) or forbidden actions on a resource the caller *can* legitimately see (e.g., cancelling own `ON_THE_WAY` order, or a courier attempting `CANCELLED`).

### 4.2 Guard & Pipeline Execution Order (Days 63–64)
1. `RequestIdMiddleware` assigns or preserves `x-request-id`.
2. `ThrottlerGuard` (`APP_GUARD` #1) rejects rate-limit floods before JWT verification.
3. `JwtAuthGuard` (`APP_GUARD` #2) verifies HS256 JWT unless `@Public()`.
4. `RolesGuard` (`APP_GUARD` #3) checks `@Roles(...)`.
5. Route policy guard (`OrderPolicyGuard` / `DishPolicyGuard` / `RestaurantPolicyGuard`) runs **before** `FileInterceptor` so unauthorized uploads are rejected before reading body bytes.
6. `FileInterceptor` (2 MB Multer cap) -> `RequiredImageFilePipe` -> `ImagePipelineService` (`fileTypeFromBuffer` + `sharp` WebP resize/EXIF strip) -> `StorageService` (UUID key + path-escape check + rollback/cleanup).

### 4.3 Transactional Notification Channel Matrix (Day 65)

| Notification | Urgency | Channel | Idempotency Key | Rationale |
|---|---|---|---|---|
| Order confirmed | Low | Email + in-app | `order-confirmed:<orderId>` | Receipt to keep; non-blocking via `.catch()` |
| Order status changed | Medium | In-app (live) | `order-status:<orderId>:<status>` | User is actively watching status |
| Rider is outside | High | SMS | `rider-outside:<orderId>` | Immediate action; reaches feature phones |
| Restaurant: new order | High | In-app + sound | `restaurant-new:<orderId>` | Kitchen tablet is always on |
| Payment failed | High | SMS + email | `payment-failed:<orderId>` | Financial record + immediate action |
| Password reset | Immediate | Email only | None (new per request) | Must reach verified inbox |

---

## 5. Automated Test Results & Postman / Newman Execution

> **Note on Postman Execution:** Postman Desktop is not installed in this Windows environment. The complete Postman Collection v2.1 ([Addis_Eats_Module4_Day61_65.postman_collection.json](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/postman/Addis_Eats_Module4_Day61_65.postman_collection.json)) and Environment ([Addis_Eats_Local.postman_environment.json](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/postman/Addis_Eats_Local.postman_environment.json)) were executed directly against the live Day 65 server (`http://localhost:3095`) using Postman's official CLI runner (**Newman** + `newman-reporter-htmlextra`), and screenshots were captured from the live Swagger UI, Newman HTML report, captured request/response assertions, and rendered email HTML.

### 5.1 Build, Lint & Jest Verification (Days 61–65)

| Day | `npm run build` | `npm run lint` (`oxlint`) | Unit Tests (`npm test`) | E2E Tests (`test:e2e`) |
|---|---|---|---|---|
| **Day 61** | Pass (0 errors) | Pass (0 warnings, 0 errors) | `—` | **5 / 5 passed** |
| **Day 62** | Pass (0 errors) | Pass (0 warnings, 0 errors) | **8 / 8 passed** (`order.policy.spec.ts`) | **6 / 6 passed** |
| **Day 63** | Pass (0 errors) | Pass (0 warnings, 0 errors) | **8 / 8 passed** | **5 / 5 passed** (incl. 400 `/restaurants` + 429 + 413) |
| **Day 64** | Pass (0 errors) | Pass (0 warnings, 0 errors) | **8 / 8 passed** | **2 / 2 suites (all 9 matrix checks + rollback/EXIF/traversal)** |
| **Day 65** | Pass (0 errors) | Pass (0 warnings, 0 errors) | **8 / 8 passed** | **2 / 2 passed** (HTML/TXT render, masking, idempotency, `BrokenMailer` -> `201`) |

### 5.2 Live Newman / Postman Run Summary
- **Executed Requests:** `41 / 41` passed (`0` failed)
- **Executed Assertions (`pm.test`):** `59 / 59` passed (`0` failed)
- **Total Run Duration:** `5s` (average response time: `40ms`, min `3ms`, max `186ms`)
- **Full Newman HTML Report:** [newman-report.html](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/postman/newman-report.html)

### 5.3 Postman Test Case Matrix (`TC-01` to `TC-41`)

| ID | Day | Request | Expected | Actual | Assertions |
|---|---|---|---|---|---|
| `TC-01` | 61 | `GET /restaurants` (no token) | `200` array | `200 OK` (72ms) | Pass (2/2) |
| `TC-02` | 61 | `GET /orders` (no token) | `401` + 5-field error | `401 Unauthorized` (14ms) | Pass (2/2) |
| `TC-03` | 61 | `POST /auth/register` (new customer) | `201` `UserDto` (no hash) | `201 Created` (101ms) | Pass (2/2) |
| `TC-04` | 61 | `POST /auth/register` (duplicate email) | `409 Conflict` | `409 Conflict` (9ms) | Pass (1/1) |
| `TC-05` | 61 | `POST /auth/login` (Almaz) | `200` + `accessToken` & `refreshToken` | `200 OK` (155ms) | Pass (2/2) |
| `TC-06` | 61 | `GET /auth/me` (Almaz Bearer) | `200` `{ id: 1, email, roles }` | `200 OK` (9ms) | Pass (2/2) |
| `TC-07` | 61 | `GET /orders` (tampered JWT payload) | `401 Unauthorized` | `401 Unauthorized` (6ms) | Pass (1/1) |
| `TC-08` | 61 | `POST /auth/refresh` (valid refresh) | `200` rotated pair | `200 OK` (160ms) | Pass (1/1) |
| `TC-09` | 61 | `POST /auth/refresh` (reused old token) | `401 Invalid refresh token` | `401 Unauthorized` (84ms) | Pass (1/1) |
| `TC-10` | 62 | `POST /auth/login` (Courier) | `200` token | `200 OK` (186ms) | Pass (1/1) |
| `TC-11` | 62 | `POST /auth/login` (Restaurant) | `200` token | `200 OK` (178ms) | Pass (1/1) |
| `TC-12` | 62 | `POST /auth/login` (Staff) | `200` token | `200 OK` (155ms) | Pass (1/1) |
| `TC-13` | 62 | `GET /orders` (Almaz) | `200` only 2 own orders | `200 OK` | Pass (2/2) |
| `TC-14` | 62 | `GET /orders` (Staff) | `200` all 4 orders | `200 OK` | Pass (2/2) |
| `TC-15` | 62 | `GET /orders/1` (Almaz own) | `200 OK` | `200 OK` | Pass (1/1) |
| `TC-16` | 62 | `GET /orders/2` (Almaz -> Dawit's order) | `404` (`Order 2 not found`) | `404 Not Found` | Pass (2/2) |
| `TC-17` | 62 | `GET /orders/9999` (missing) | `404` | `404 Not Found` | Pass (1/1) |
| `TC-18` | 62 | `POST /orders/1/cancel` (Almaz `PENDING`) | `204 No Content` | `204 No Content` | Pass (1/1) |
| `TC-19` | 62 | `POST /orders/3/cancel` (Almaz `ON_THE_WAY`) | `403 Forbidden` | `403 Forbidden` (5ms) | Pass (1/1) |
| `TC-20` | 62 | `PATCH /orders/3/status` (Courier -> `DELIVERED`) | `200` `status: DELIVERED` | `200 OK` (6ms) | Pass (2/2) |
| `TC-21` | 62 | `PATCH /orders/2/status` (Courier -> `CANCELLED`) | `403 Forbidden` | `403 Forbidden` (6ms) | Pass (1/1) |
| `TC-22` | 62 | `PATCH /dishes/1` (Restaurant 1 own dish) | `200 OK` | `200 OK` (8ms) | Pass (1/1) |
| `TC-23` | 62 | `PATCH /dishes/3` (Restaurant 1 -> Rest 2 dish) | `403 Forbidden` | `403 Forbidden` (5ms) | Pass (1/1) |
| `TC-24` | 62 | `DELETE /orders/4` (Almaz customer) | `403 Forbidden` | `403 Forbidden` (5ms) | Pass (1/1) |
| `TC-25` | 62 | `DELETE /orders/4` (Staff) | `204 No Content` | `204 No Content` (5ms) | Pass (1/1) |
| `TC-26` | 64 | `POST /restaurants/1/image` (valid JPEG) | `201` UUID WebP full + thumb | `201 Created` (154ms) | Pass (2/2) |
| `TC-27` | 64 | `POST /dishes/1/image` (valid PNG) | `201` UUID WebP full + thumb | `201 Created` (114ms) | Pass (1/1) |
| `TC-28` | 64 | `POST /restaurants/1/image` (Almaz customer) | `403 Forbidden` | `403 Forbidden` (6ms) | Pass (1/1) |
| `TC-29` | 64 | `POST /restaurants/2/image` (Restaurant 1) | `403 Forbidden` | `403 Forbidden` (5ms) | Pass (1/1) |
| `TC-30` | 64 | `POST /restaurants/1/image` (no file) | `400 Bad Request` | `400 Bad Request` (6ms) | Pass (1/1) |
| `TC-31` | 64 | `POST /restaurants/1/image` (`shell.php.jpg`) | `422 Unprocessable Entity` | `422 Unprocessable Entity` (12ms) | Pass (1/1) |
| `TC-32` | 64 | `POST /restaurants/1/image` (`huge-3mb.jpg`) | `413 Payload Too Large` | `413 Payload Too Large` (17ms) | Pass (1/1) |
| `TC-33` | 64 | `GET /restaurants/1` | `200` with `imageUrl` & `thumbUrl` | `200 OK` (4ms) | Pass (2/2) |
| `TC-34` | 65 | `POST /orders` (Almaz places order) | `201` + `Location` + `60000` santim + async email | `201 Created` (40ms) | Pass (3/3) |
| `TC-35` | 65 | `GET /orders` (Almaz) | `200` now 3 orders | `200 OK` (7ms) | Pass (2/2) |
| `TC-36` | 63 | `GET /health` | `200 { ok: true }` + Helmet headers | `200 OK` (3ms) | Pass (2/2) |
| `TC-37` | 63 | `OPTIONS /orders` (`https://addiseats.et`) | `204` + `Allow-Origin` echoed | `204 No Content` (3ms) | Pass (1/1) |
| `TC-38` | 63 | `OPTIONS /orders` (`https://evil.example`) | No `Allow-Origin` header | `204 No Content` (5ms) | Pass (1/1) |
| `TC-39` | 63 | `POST /auth/register` (`"roles":["staff"]`) | `400` naming `roles` | `400 Bad Request` (7ms) | Pass (1/1) |
| `TC-40` | 63 | `POST /auth/login` (wrong password) | `401 "Invalid credentials"` | `401 Unauthorized` (70ms) | Pass (2/2) |
| `TC-41` | 63 | `POST /auth/login` (6th attempt in 15m) | `429` + `Retry-After` + `requestId` | `429 Too Many Requests` (5ms) | Pass (3/3) |

---

## 6. Visual Evidence & Screenshots

### 6.1 Live Swagger UI (`/docs`)
![Swagger UI Overview](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/screenshots/01-swagger-ui-overview.png)

### 6.2 Postman Collection Execution Summary (Newman HTML Report)
![Newman Report Summary](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/screenshots/02-newman-report-summary.png)

### 6.3 Captured Request/Response Evidence: Days 61–62 (`TC-01` to `TC-14`)
![Newman Requests TC-01 to TC-14](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/screenshots/03-newman-tc01-14-auth.png)

### 6.4 Captured Request/Response Evidence: Days 62 & 64 (`TC-15` to `TC-28`)
![Newman Requests TC-15 to TC-28](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/screenshots/04-newman-tc15-28-authz-uploads.png)

### 6.5 Captured Request/Response Evidence: Days 63–65 (`TC-29` to `TC-41`)
![Newman Requests TC-29 to TC-41](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/screenshots/05-newman-tc29-41-security-mail.png)

### 6.6 Rendered Order Confirmation Email (`ConsoleMailerService` Output)
![Rendered Order Confirmation Email](file:///c:/Users/Beza/Desktop/starting%20the%20rest/docs/screenshots/06-order-confirmation-email.png)
