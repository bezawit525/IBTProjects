# Day 72 — Capstone Build I Checklist

- [x] `GET /api/v1/restaurants/:id/dishes` queries live `DishesService`, returns `Page<DishView>`, and returns `404` when restaurant does not exist.
- [x] Every collection route (`GET /restaurants`, `GET /restaurants/:id/dishes`, `GET /dishes`, `GET /orders`) returns `{ items, total, page, pageSize }`.
- [x] `PATCH /api/v1/dishes/:id` uses `DishPolicyGuard` (`restaurant` own menu / `staff`) and rejects mass-assignment of `restaurantId`.
- [x] `OrderLine` snapshots `unitPriceSantim` at order creation; all DTOs and seeds use integer `*Santim` with zero float `price`/`total` fields.
- [x] `OrdersService.updateStatus` uses `TRANSITIONS` table; all 25 `(from, to)` transition pairs tested (6 legal passing, 19 throwing `409 ConflictException`).
- [x] `DESIGN.md` Section 7 strikes completed Day 72 divergences and Postman collection passes 100% green.
