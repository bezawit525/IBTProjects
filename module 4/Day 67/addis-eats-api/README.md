# Addis Eats API — Day 66: WebSockets & Real-Time

Day 66 adds real-time order tracking and kitchen order feeds over a Socket.IO `/orders` gateway backed by Day 61 JWT handshake verification, Day 62 `OrderPolicy`, `@nestjs/event-emitter`, and an optional Redis multi-instance adapter.

## Highlights
- `OrdersGateway` (`/orders`) with explicit CORS allow-list, `WsAuthService` handshake verification (`auth.token`), and `disconnect(true)` on invalid/missing tokens.
- Auto-joins `user:{id}` and `restaurant:{id}` (for restaurant accounts); `watchOrder` checks `OrderPolicy.can(user, 'read', order)` before joining `order:{id}` and throws `WsException('Not found')` when denied.
- `OrdersService` emits domain events (`order.internal.created`, `order.internal.status.changed`) via `EventEmitter2` and imports nothing from `OrdersGateway`.
- Static two-pane test harness at `public/live.html` (served outside production at `/live-client/live.html`).
- Event contract documented in [docs/events.md](docs/events.md).

## Run & Verify
```bash
npm install
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
```
