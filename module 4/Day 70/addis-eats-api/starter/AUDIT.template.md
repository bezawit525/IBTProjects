# Codebase Audit Template (Student Starter)

Record BEFORE and AFTER counts across `src/` for all 12 static hygiene checks:

| # | Check | Command / Pattern | Before | After | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Raw `process.env` outside config | `grep -rn 'process\.env' src/ --exclude=config.service.ts` | | 0 | |
| 2 | `forwardRef` circular hacks | `grep -rn 'forwardRef' src/` | | 0 | |
| 3 | Bare `console.log/warn/error` | `grep -rn 'console\.' src/` | | 0 | |
| 4 | Hardcoded `localhost` URLs in `src/` | `grep -rn 'localhost' src/` | | 0 | |
| 5 | Legacy `ApiKeyGuard` references | `grep -rn 'ApiKeyGuard' src/` | | 0 | |
| 6 | Hardcoded secrets heuristic | Inspect literals matching `secret = "..."` | | 0 | |
| 7 | `ValidationPipe` consistency | `grep -rn 'ValidationPipe' src/` | | >=1 | |
| 8 | Public route audit (`@Public`) | `grep -rn '@Public(' src/` | | Reviewed | |
| 9 | Role-guarded routes (`@Roles`) | `grep -rn '@Roles(' src/` | | Reviewed | |
| 10 | WebSocket handlers audited | `grep -rn '@WebSocketGateway\|@SubscribeMessage' src/` | | Reviewed | |
| 11 | Queue/Cron handlers audited | `grep -rn '@Processor\|@Cron' src/` | | Reviewed | |
| 12 | Total HTTP endpoints cataloged | Count `@Get/@Post/@Patch/@Delete` | | Cataloged | |
