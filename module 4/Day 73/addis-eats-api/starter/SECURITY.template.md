# Security Audit — <Project Name>

## Audit Entry 1 — Day 63 Baseline
| # | Attack | Expected | Observed | Control |
|---|---|---|---|---|
| 1..10 | ... | ... | ... | ... |

## Audit Entry 2 — Day 73 Capstone Re-run (<YYYY-MM-DD>)
| # | Attack | Expected | Observed | Control |
|---|---|---|---|---|
| 11 | Cross-restaurant dish mutation (`PATCH /dishes/3`) | 403 / 404 | | |
| 12 | Dish `restaurantId` mass assignment | 400 | | |
| 13 | Menu enumeration `1..200` (zero `500`s) | 200 / 404 | | |
