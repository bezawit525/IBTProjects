# Addis Eats API — Day 63: API Security

Day 63 hardens the API with `helmet`, explicit CORS allow-lists, `@nestjs/throttler` (global + strict auth limits + `@SkipThrottle()` on `/api/v1/health`), `100kb` JSON body limits (`413`), and the 10-attack OWASP audit documented in `SECURITY.md`.

## Run & Test
```bash
npm run build
npm run lint
npm test
npm run test:e2e
```
