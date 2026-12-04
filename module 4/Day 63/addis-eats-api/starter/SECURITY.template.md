# Security Audit Template — Day 63

Fill in every row honestly from observed `starter/attack.sh` and CORS test runs.

| # | Attack | Expected | Observed | Status |
|---|---|---|---|---|
| 1 | `GET /orders/1..500` as Almaz | 404 | _record observation_ | Pending |
| 2 | `POST /auth/register` with `"roles": ["staff"]` | 400 | _record observation_ | Pending |
| 3 | Six wrong logins | 429 + `Retry-After` | _record observation_ | Pending |
| 4 | 5 MB JSON body | 413 | _record observation_ | Pending |
| 5 | `DELETE /orders/1` as customer | 403 | _record observation_ | Pending |
| 6 | `GET /orders` with no token | 401 | _record observation_ | Pending |
| 7 | Expired or tampered JWT | 401 | _record observation_ | Pending |
| 8 | `GET /docs` with `NODE_ENV=production` | 404 | _record observation_ | Pending |
| 9 | Preflight from `https://evil.example` | Denied | _record observation_ | Pending |
| 10 | Unexpected 500 error body | No stack trace | _record observation_ | Pending |
