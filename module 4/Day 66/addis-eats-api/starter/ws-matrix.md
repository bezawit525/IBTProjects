# Day 66 WebSocket Test Matrix — Eight Scenarios

| # | Scenario | Expected Behaviour |
|---|---|---|
| 1 | Connect without token | Server disconnects socket immediately (`disconnect(true)`) |
| 2 | Connect with token in `?token=` query only | Server rejects handshake and disconnects immediately |
| 3 | Connect with valid Almaz JWT | Connects, joins `user:1`, logs connection |
| 4 | Almaz emits `watchOrder { orderId: 1 }` (own order) | Emits `watching` `{ orderId: 1 }` and acks `{ status: 'watching', orderId: 1 }` |
| 5 | Staff `PATCH /orders/1/status` (`PREPARING`) | Almaz receives `order.status` event `{ orderId: 1, status: 'PREPARING', at }` |
| 6 | Almaz emits `watchOrder { orderId: 2 }` (Dawit's order) | Throws `WsException('Not found')`; Almaz never receives Order 2 events |
| 7 | Restaurant `4` connects with `restaurantId: 1`; Almaz creates order at Restaurant 1 | Restaurant socket auto-joins `restaurant:1` and receives `order.created` |
| 8 | Client disconnects while Order 1 moves to `ON_THE_WAY`, then reconnects | Client re-emits `watchOrder` and re-fetches `GET /orders/1` showing `ON_THE_WAY` |
