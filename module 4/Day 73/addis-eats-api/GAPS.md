# Known Gaps & Trade-offs — Addis Eats API (Day 73)

1. **In-Memory Repositories Deferred to PostgreSQL + Prisma (`scoped out`)**
   - `UsersService`, `RestaurantsService`, `DishesService`, `OrdersService`, and `SupportService` store data in per-process memory initialized from seeds. Process restarts reset runtime mutations until Module 5 introduces database migrations behind the existing service boundaries.

2. **External Redis Optional in Local Runs (`known limitation`)**
   - `QueueProducerModule` and `RedisIoAdapter` fall back to `InMemoryQueueService` and single-process Socket.IO rooms when `REDIS_URL` is unset. Multi-instance production clusters require Redis for shared queue jobs, WebSocket adapters, and distributed rate limits.

3. **Single Refresh-Token Hash per User (`known limitation`)**
   - `POST /api/v1/auth/logout` clears `user.refreshHash` globally for that account rather than revoking per-device JTI sessions. Multi-device independent logout requires a dedicated refresh-session table in Module 5.

4. **Customer-Facing Live `dish.updated` Broadcast (`considered and refused`)**
   - Considered emitting `dish.updated` (price and `available` changes) to all connected customer sockets, and **explicitly refused** it: pushing live menu diffs globally creates unauthenticated/cross-tenant broadcast fanout and noisy client state. Today `dish.updated` pushes only to `restaurant:${restaurantId}` on `/restaurants`; customers observe updated availability/prices on `GET /restaurants/:id/dishes` and at order validation (`400`).

5. **Foreign Dish Edit Stealth Code (`found today`)**
   - `OrderPolicyGuard` returns stealth `404` on stranger orders, whereas `DishPolicyGuard` (`PATCH /api/v1/dishes/:id`) returns `403` when a restaurant edits another tenant's dish. Both prevent horizontal escalation without leaking owner metadata; unifying `DishPolicyGuard` to stealth `404` can be evaluated if menu IDs become private.

6. **Request-to-Worker `reqId` Correlation & Swagger Completion (`next: Day 74`)**
   - Queued jobs (`order-confirmed`, `order-status`) do not yet carry the originating HTTP `x-request-id` in worker completion logs, and `docs:export` / full DTO `@ApiProperty` examples will be completed on Day 74 without adding new runtime features.
