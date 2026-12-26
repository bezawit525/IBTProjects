# Codebase Capstone Audit — Addis Eats API (Day 70)

This audit records exact static measurements across `src/**/*.ts` before Day 70 consolidation and after migrating all configuration into `@nestjs/config` + Joi (`src/common/config.service.ts`).

| # | Check | Before (Day 69 Baseline) | After (Day 70 Hardened) | Action Taken / Notes |
| --- | --- | --- | --- | --- |
| 1 | `process.env` outside `src/common/config.service.ts` | 16 (13 in runtime files + 3 in spec) | **0** | Consolidated `app.setup.ts`, `main.ts`, `logger.config.ts`, `mail.module.ts`, `queue.module.ts`, and `notifications.processor.spec.ts` onto `ConfigService` + Joi schema. |
| 2 | Circular dependency bypass (`forwardRef`) | 0 | **0** | Kept clean acyclic producer/worker split (`QueueProducerModule` -> `QueueWorkerModule`). |
| 3 | Unstructured `console.(log\|warn\|error)` in `src/` | 0 | **0** | All logging uses `nestjs-pino` (`PinoLogger`) with PII redaction (`req.headers.authorization`, `phone`, `password`). |
| 4 | Hardcoded `localhost` literals in `src/` | 0 | **0** | Origins and ports injected cleanly from validated env (`CORS_ORIGINS`, `PORT`). |
| 5 | Legacy `ApiKeyGuard` leftovers | 0 | **0** | Unified on global `HttpThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, and per-resource policy guards. |
| 6 | Hardcoded secret heuristics in `src/` | 0 | **0** | `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` required (`>= 16` chars) at boot via Joi; fail-fast tested. |
| 7 | `ValidationPipe` enforcement sites | 5 | **5** | Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) + WS/upload pipes aligned. |
| 8 | Explicitly `@Public()` routes | 9 | **9** | Scoped strictly to `/health`, `/auth/{register,login,refresh}`, public restaurant/dish reads, and root docs/static. |
| 9 | Role-restricted routes (`@Roles`) | 17 | **17** | All mutating/admin/customer/staff handlers guarded explicitly. |
| 10 | WebSocket gateway & message handlers | 3 | **3** | `/orders` gateway + `watchOrder` protected by `WsAuthService` + `OrderPolicy`. |
| 11 | Async workers & cron jobs (`@Processor` / `@Cron`) | 2 | **2** | BullMQ `notifications` processor (`5` retries + backoff) & Sunday 03:00 EAT orphan sweep. |
| 12 | Versioned HTTP route decorators | 29 | **29** | All 29 handlers versioned under `/api/v1/*` and verified in Postman/Newman (`44` executed, `89` assertions, `0` failed). |
