# Addis Eats API Standard — Day 62

## Versioning and resource design
All resources use URI versioning under `/api/v1`. Collection paths are plural nouns. Filters belong in query parameters. Create returns 201 and a `Location` header; deletes and cancellations return 204.

## Authentication & Authorization
- Authentication uses Bearer JWT access tokens (`JwtAuthGuard` registered globally before `RolesGuard`). Public endpoints opt out via `@Public()`.
- Four roles are defined: `customer`, `courier`, `restaurant`, `staff`.
- Coarse role checks use `@Roles(...)` and `RolesGuard`, which returns `403 Forbidden` with `Insufficient role`.
- Resource-level ownership and state rules are enforced via `OrderPolicy` / `OrderPolicyGuard` (`@CheckPolicy`) and `DishPolicy` / `DishPolicyGuard` (`@CheckDishPolicy`).
- Collection endpoints (`GET /api/v1/orders`) filter results by `req.user` in `OrdersService`.

## 403 vs 404 Authorisation Contract
- **404 Not Found**: Returned when a caller attempts to access or act on a resource they have no right to see (e.g., Customer A requesting or acting on Customer B's order). The response body and status (`Order <id> not found`) are byte-identical to a non-existent order ID so callers cannot enumerate order IDs. The server logs the true `403` attempt for auditability.
- **403 Forbidden**: Returned when a caller has an insufficient role (`RolesGuard`) or attempts an action they are not permitted to perform on a resource they CAN legitimately see (e.g., a customer attempting to cancel their own `ON_THE_WAY` order, or a courier attempting to delete an assigned order).

## Token Snapshot Window
Roles are embedded in the short-lived access token (`15m`). A role change or demotion takes effect within at most 15 minutes (when the access token expires).

## Business rules and invariants
Order status transitions:
- `PENDING` -> `PREPARING` or `CANCELLED`
- `PREPARING` -> `ON_THE_WAY` or `CANCELLED`
- `ON_THE_WAY` -> `DELIVERED`
- `DELIVERED` and `CANCELLED` are terminal

An invalid transition returns `409 Conflict`.

## Error response contract
Every error response has exactly these five top-level fields:
`{ statusCode, message, path, timestamp, requestId }`.
`requestId` comes from the `x-request-id` request header, or is `null`.
Stack traces are never sent to clients.
