# Addis Eats WebSocket Event Contract (`/orders` Namespace)

This document complements [openapi.json](../openapi.json) for real-time events delivered over Socket.IO.

## Connection & Authentication

- **Namespace:** `/orders`
- **Transport:** WebSocket (`wss://` in production) with Socket.IO long-polling fallback.
- **CORS:** Restricted to configured `CORS_ORIGINS` / `WEB_ORIGIN` allow-list (`credentials: true`).
- **Handshake Auth:** Pass the Day 61 JWT access token inside `handshake.auth.token`:
  ```ts
  io('/orders', { auth: { token: accessToken } });
  ```
  Tokens are never accepted from query strings (`?token=...`). Missing, expired, or invalid tokens call `client.disconnect(true)` immediately.

## Rooms

| Room Pattern | Who Joins | When | What It Receives |
|---|---|---|---|
| `user:{id}` | Any authenticated user | Automatically in `handleConnection` | Personal updates across the user's sessions |
| `restaurant:{id}` | `restaurant` accounts with `restaurantId` | Automatically in `handleConnection` | `order.created`, `order.status`, `order.cancelled` for that kitchen |
| `order:{id}` | Caller authorized by `OrderPolicy.can(user, 'read', order)` | On `watchOrder` event | `order.status`, `order.cancelled` for that single order |

## Client -> Server Events

| Event | Payload DTO | Validation / Policy | Acknowledgement |
|---|---|---|---|
| `watchOrder` | `{ orderId: number }` (`WatchOrderDto`) | `OrderPolicy.can(user, 'read', order)`; throws `WsException('Not found')` on missing or unauthorized orders | Emits `watching` `{ orderId }` and acks `{ status: 'watching', orderId }` |
| `unwatchOrder` | `{ orderId: number }` (`WatchOrderDto`) | Leaves `order:{orderId}` room | `{ event: 'unwatched', data: { orderId } }` |

## Server -> Client Events

Events are named after facts, contain minimal IDs + timestamps (`ISO 8601`), and follow additive-only versioning:

### `order.status`
Emitted when `OrdersService.updateStatus()` or `OrdersService.cancel()` transitions an order.
```json
{
  "orderId": 1,
  "status": "PREPARING",
  "at": "2026-12-07T06:30:00.000Z"
}
```

### `order.created`
Emitted to `restaurant:{restaurantId}` when a new order is created.
```json
{
  "orderId": 5,
  "restaurantId": 1,
  "status": "PENDING",
  "at": "2026-12-07T06:30:00.000Z"
}
```

### `order.cancelled`
Emitted alongside `order.status` when an order transitions to `CANCELLED`.

## Reconnection Rule
Sockets are a hint that state changed, never the source of truth. On every `connect` event (initial or reconnect), clients MUST:
1. Re-emit `watchOrder` for the active order.
2. Re-fetch `GET /api/v1/orders/:id` to catch any events missed while disconnected.
