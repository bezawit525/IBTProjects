# Module 4 Capstone Reflection — Addis Eats API

## What I would do differently
I would define the shared `Page<T>` contract and the declarative `TRANSITIONS` matrix on Day 57 when drafting `api-standard.md`, rather than allowing bare arrays and scattered conditional state checks to accumulate through Days 61–70. Fixing contract shape and integer-only `*Santim` money DTOs upfront avoids rewriting Postman assertions and historical order snapshot logic mid-capstone. I would also route every domain side effect through `EventEmitter2` listeners from the start so `OrdersService` never depends on the queue or gateway directly.

## What I did not understand until late
How strongly authorization testing differs from functional testing until we ran the full 45-cell matrix (`9 routes x 5 roles`) and Attacks 11–13 on Day 73. Seeing how `OrderPolicyGuard` (stealth `404`), `DishPolicyGuard` (`403` vs `404`), `forbidNonWhitelisted` (`restaurantId` mass assignment), and room-scoped WebSocket emits (`/restaurants` vs `/orders`) interact across roles made authorization feel concrete instead of theoretical. Similarly, propagating one `x-request-id` via `AsyncLocalStorage` into background queue payloads showed why observability must cross async boundaries, not stop at HTTP middleware.

## The decision I am least sure about
Keeping `DishPolicyGuard` on `PATCH /api/v1/dishes/:id` returning `403 Forbidden` on another restaurant's dish while `OrderPolicyGuard` returns stealth `404 Not Found` on stranger orders. Even though dishes are already publicly listed on `GET /api/v1/restaurants/:id/dishes` (so dish IDs are not secrets), unifying both guards on a single documented rule or revisiting multi-session refresh token revocation (`POST /auth/logout` currently clears `refreshHash` globally rather than per JTI) will matter under real traffic.

## What I want from Module 5
Swapping the in-memory `Map`/array stores behind `UsersService`, `RestaurantsService`, `DishesService`, `OrdersService`, and `SupportService` cleanly onto PostgreSQL with ACID transactions (wrapping order creation, `unitPriceSantim` line snapshots, and stock/availability checks atomically) and database-backed multi-device refresh token sessions, plus running the Redis BullMQ worker as a live container alongside CI migrations.
