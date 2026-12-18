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
- `00 Setup`: Health check + logins (`almaz`, `dawit`, `restaurant`, `staff`) saving Bearer tokens
- `01 Restaurants`: Catalog reads, missing IDs (`404`), validation (`400`), AI dish description drafts + customer refusal
- `02 Orders`: Chained `POST -> GET -> PATCH /status` lifecycle + customer/state-jump refusals (`403`/`409`)
- `03 Access control`: Cross-tenant `404` (never leaking `"not yours"`), cross-restaurant kitchen refusal, staff-only endpoints
- `04 Security`: Bad JSON, mass assignment, non-whitelisted fields, tampered JWT, missing file upload, invalid login `401`, rate-limit `429`, helmet headers
- `05 Async`: `POST /support-messages` (`201` with `category: null`) followed by conditional Newman polling on `GET /support-messages/:id`
