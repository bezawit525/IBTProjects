# Addis Eats API — Day 61: Authentication (JWT)

Day 61 replaces the temporary `ApiKeyGuard` scaffolding with real user accounts, `argon2id` password hashing, JWT access/refresh tokens, and a global `JwtAuthGuard` with `@Public()` exceptions.

## Environment
Copy `.env.example` to `.env` and set both secrets (`JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`). Never commit `.env`.

## Run & Test
```bash
npm install
npm run build
npm run lint
npm run test:e2e
```
