# Addis Eats API — Day 69 (Postman & Newman Suite)

## Prerequisites
- Node.js 22+
- Dependencies installed via `npm install`

## Quick Start (Colleague Instructions)

1. Copy `.env.example` to `.env` and set non-empty `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values (32+ chars).
2. Copy `postman/local.postman_environment.example.json` to `postman/local.postman_environment.json` (git-ignored) and set `seedPassword` (local seed password: `password123`).
3. Start the API server:
   ```bash
   npm run start:dev
   ```
4. In a second terminal, run the entire Postman collection with Newman (generates `reports/api-report.html`):
   ```bash
   npm run test:api
   ```
   Or supply the password via `--env-var`:
   ```bash
   npx newman run postman/addis-eats.postman_collection.json -e postman/local.postman_environment.example.json --env-var baseUrl=http://localhost:3000 --env-var seedPassword=password123
   ```

## Collection Structure
- `00 Setup`: Health check + logins (`almaz`, `dawit`, `restaurant`, `staff`) setting collection-level `accessToken` and role tokens
- `01 Restaurants`: Catalog reads with chained `restaurantId`/`dishId`/`otherDishId` (zero hard-coded IDs), missing IDs (`404`), validation (`400`), AI dish description draft + customer refusal (`403`)
- `02 Orders`: Chained `POST -> GET -> PATCH /status` lifecycle + customer/state-jump refusals (`403`/`409`) with integer `totalSantim` checks
- `03 Access control`: Unauthenticated `401`, cross-tenant `404` (verifies no `"not yours"` leak), cross-restaurant kitchen refusal (`403`), staff-only endpoints
- `04 Security`: Helmet headers, enumeration stealth (`404`), role escalation (`400`), wrong password (`401`), 6th login throttle (`429` + `Retry-After`), oversized body (`413`), customer `DELETE` (`403`), missing auth (`401`), expired/tampered JWT (`401`), `OPTIONS` CORS denial (`evil.example`), mass assignment (`400`), empty upload (`4xx`), malformed JSON (`400`)
- `05 Async`: `POST /support-messages` (`201` with `category: null`) followed by bounded `setNextRequest` polling on `GET /support-messages/:id` (no fixed sleep)
