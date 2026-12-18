# Capstone Live Demo & Rehearsal Script (< 5 Minutes)

> Target time: **4:00–4:30** cleanly leaving **0:30** buffer. Pre-flight check: server booted (`npm run build && node dist/main.js`) or run inside an isolated E2E showcase.

## Step 1 — Architecture & Design Walkthrough (`0:30`)
- **Action:** Show `DESIGN.md` Mermaid ER diagram & 6-transition `TRANSITIONS` table, plus `GAPS.md` (notably item #4: refusing customer broadcast of `dish.updated`).
- **Command:** `head -n 65 DESIGN.md`
- **Say:** *"Addis Eats models six core entities in whole-santim integer currency, enforces a declarative six-transition order machine, and keeps persistence behind service ports ready for Module 5."*

## Step 2 — Happy Path Ordering + Paginated Menu (`0:45`)
- **Command:**
  ```bash
  curl -sf http://127.0.0.1:3000/api/v1/restaurants/1/dishes
  ```
- **Then place an order as Almaz:**
  ```bash
  REQ_ID="demo-$(date +%s)"
  TOKEN=$(curl -sf -X POST http://127.0.0.1:3000/api/v1/auth/login -H 'Content-Type: application/json' -d '{"email":"almaz@example.et","password":"password123"}' | node -e "console.log(JSON.parse(require('fs').readFileSync(0,'utf8')).accessToken)")
  curl -i -s -X POST http://127.0.0.1:3000/api/v1/orders -H "Authorization: Bearer $TOKEN" -H "x-request-id: $REQ_ID" -H 'Content-Type: application/json' -d '{"area":"Bole","phone":"+251911223344","lines":[{"dishId":1,"quantity":2}]}'
  ```
- **Say:** *"Every collection endpoint returns `{ items, total, page, pageSize }`, and `POST /orders` snapshots `unitPriceSantim` on `OrderLine` server-side while returning `201` with a `Location` header."*

## Step 3 — End-to-End Request-to-Job Log Correlation (`0:35`)
- **Command:** `grep "$REQ_ID" tmp/app.log` *(shows `request` -> `order created` -> `request completed` -> `job queued` -> `job completed`)*
- **Redaction check:** `grep -E "eyJ|\\+251911223344|almaz@" tmp/app.log || echo "0 leaks"`
- **Say:** *"One `reqId` traces an HTTP order all the way through background notification completion, with JWTs, phones, and raw emails stripped from every log line."*

## Step 4 — Authorization & Stealth 404 Matrix (`0:35`)
- **Command:** `bash scripts/authz-matrix.sh` *(45 cells across 9 routes x 5 roles)*
- **Say:** *"Nine routes tested across customer, courier, restaurant, staff, and anonymous callers: 45 of 45 pass, and stranger order lookups return stealth 404 rather than leaking IDs."*

## Step 5 — Live Attack Re-run (`0:30`)
- **Command:** `bash scripts/attack.sh` *(Attacks 1–13 including `restaurantId` mass-assignment rejection and 1..200 menu enumeration)*
- **Say:** *"All thirteen baseline and cross-tenant attacks fail with deterministic 400, 401, 403, 404, 413, or 429 responses and zero server 500s."*

## Step 6 — Targeted WebSocket Event Isolation (`0:35`)
- **Action:** Point to `test/day73.e2e-spec.ts` / run `PATCH /dishes/1` while `/restaurants` Socket.IO clients for Restaurant #1 and Customer are connected.
- **Say:** *"Editing Habesha 2000's dish pushes `dish.updated` strictly into room `restaurant:1`; customers receive zero unsolicited menu events."*

## Step 7 — AI Triage & OpenAPI Export (`0:30`)
- **Command:** `npm run docs:export && ls -lh openapi.json`
- **Say:** *"Prompt evaluation scores 20/20 on English and Amharic support cases, and `npm run docs:export` generates a complete `openapi.json` without binding a port."*

## Step 8 — Honest Gaps & Close (`0:30`)
- **Action:** Summarize `GAPS.md` & Module 5 PostgreSQL swap readiness.
- **Say:** *"All code divergences in `DESIGN.md` Section 7 are closed; remaining multi-instance items live openly in `GAPS.md`."*

## Fallback Plan
- If live terminal port 3000 or Redis is unavailable during presentation, run `npm run test:e2e -- --runInBand` directly (executes all 45 matrix cells, Attacks 11–13, WebSocket isolation, log correlation + PII redaction check, idempotent seed, and 53 Newman requests in ~40 seconds with zero external dependencies) and display `openapi.json` + `SECURITY.md`.
