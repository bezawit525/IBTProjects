# Capstone Assessment Evidence Sheet — Addis Eats API

| Criterion | File / Command Evidence | Measured Result |
|---|---|---|
| 1. Design & Modeling (15%) | `DESIGN.md`, `GAPS.md`, `docs/architecture.md` | 7 DESIGN sections; 6 entities + 2 User-Order links; 6 ADRs; Section 7 closed (`0` rows remaining); 6 structured gaps |
| 2. Correctness & Contracts (20%) | `src/common/pagination.ts`, `src/orders/order-transitions.ts`, `src/orders/order-transitions.spec.ts`, `src/common/policies/dish.policy.spec.ts` | Uniform `Page<T>`; immutable `OrderLine.unitPriceSantim`; 25 transition pairs (6 legal, 19 `409`); 12 `DishPolicy` cases |
| 3. Security & AuthZ (20%) | `scripts/authz-matrix.sh`, `scripts/attack.sh`, `test/day73.e2e-spec.ts`, `SECURITY.md` | 45/45 AuthZ cells pass (`9 routes x 5 roles`); 13/13 attacks blocked (0 `500`s on `/restaurants/1..200/dishes`) |
| 4. Cross-Cutting & Async (20%) | `src/common/request-context.ts`, `src/notifications/notifications.listener.ts`, `src/restaurants/restaurants.gateway.ts`, `test/day74.e2e-spec.ts` | Single `reqId` traces 5 stages (`request started` -> `order created` -> `request completed` -> `job queued` -> `job completed`); 0 JWT/phone/email leaks; `/restaurants` room isolation proven |
| 5. Docs & Demo (15%) | `README.md`, `npm run docs:export` -> `openapi.json`, `postman/addis-eats.postman_collection.json`, `demo.md` | `openapi.json` exported cleanly (`--export-only`); 53 Newman requests / 151 assertions / 0 failed; 8-step `demo.md` |
| 6. Hygiene & Reflection (10%) | `AUDIT.md`, `npm run lint`, `npm run build`, `REFLECTION.md` | `oxlint` 0 warnings / 0 errors; 0 `process.env` reads outside `src/common/config.service.ts`; 4-section `REFLECTION.md` |
