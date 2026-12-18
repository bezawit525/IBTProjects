#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"

login() {
  curl -s -X POST "$BASE_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"password123\"}" |
    node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); process.stdout.write(d.accessToken)"
}

ALMAZ=$(login "almaz@example.et")
COURIER=$(login "courier@addiseats.et")
RESTAURANT=$(login "restaurant@addiseats.et")
STAFF=$(login "staff@addiseats.et")

check() {
  local label="$1" method="$2" path="$3" token="$4" expected="$5" body="${6:-}"
  local code
  if [ -n "$body" ]; then
    code=$(curl -s -o /dev/null -w "%{http_code}" -X "$method" "$BASE_URL$path" \
      -H "Authorization: Bearer $token" -H "Content-Type: application/json" -d "$body")
  else
    code=$(curl -s -o /dev/null -w "%{http_code}" -X "$method" "$BASE_URL$path" \
      -H "Authorization: Bearer $token")
  fi
  echo "[$code == $expected] $label"
  [ "$code" = "$expected" ]
}

# Rule 1 & 2: Read order (Order 1 belongs to Almaz, restaurant 1, courier 3; Order 2 belongs to Dawit, restaurant 2)
check "Almaz reads own order 1" GET /orders/1 "$ALMAZ" 200
check "Almaz reads stranger order 2 (404)" GET /orders/2 "$ALMAZ" 404
check "Courier reads assigned order 1" GET /orders/1 "$COURIER" 200
check "Restaurant 1 reads own order 1" GET /orders/1 "$RESTAURANT" 200
check "Restaurant 1 reads other restaurant order 2 (404)" GET /orders/2 "$RESTAURANT" 404
check "Staff reads any order 2" GET /orders/2 "$STAFF" 200

# Rule 3: Cancel own PENDING order (Order 1 is PENDING, Order 3 is ON_THE_WAY)
check "Courier cannot cancel order 1 (403)" POST /orders/1/cancel "$COURIER" 403
check "Restaurant cannot cancel order 1 (403)" POST /orders/1/cancel "$RESTAURANT" 403
check "Almaz cannot cancel ON_THE_WAY order 3 (403)" POST /orders/3/cancel "$ALMAZ" 403
check "Almaz cannot cancel stranger order 2 (404)" POST /orders/2/cancel "$ALMAZ" 404
check "Almaz cancels own PENDING order 1 (204)" POST /orders/1/cancel "$ALMAZ" 204
check "Staff can cancel order 2 (204)" POST /orders/2/cancel "$STAFF" 204

# Rule 4 & 5: Courier updates status ONLY ON_THE_WAY -> DELIVERED
check "Almaz cannot update status (403)" PATCH /orders/3/status "$ALMAZ" 403 '{"status":"DELIVERED"}'
check "Courier cannot move DELIVERED order 4 (403)" PATCH /orders/4/status "$COURIER" 403 '{"status":"DELIVERED"}'
check "Courier cannot move ON_THE_WAY order 3 to CANCELLED (403)" PATCH /orders/3/status "$COURIER" 403 '{"status":"CANCELLED"}'
check "Courier moves assigned ON_THE_WAY order 3 -> DELIVERED (200)" PATCH /orders/3/status "$COURIER" 200 '{"status":"DELIVERED"}'

# Rule 6: Restaurant edits dishes ONLY on its own menu (Dish 1 is restaurant 1, Dish 3 is restaurant 2)
check "Almaz cannot edit dish 1 (403)" PATCH /dishes/1 "$ALMAZ" 403 '{"priceSantim":36000}'
check "Courier cannot edit dish 1 (403)" PATCH /dishes/1 "$COURIER" 403 '{"priceSantim":36000}'
check "Restaurant 1 edits own dish 1 (200)" PATCH /dishes/1 "$RESTAURANT" 200 '{"priceSantim":36000}'
check "Restaurant 1 cannot edit restaurant 2 dish 3 (403)" PATCH /dishes/3 "$RESTAURANT" 403 '{"priceSantim":41000}'
check "Staff edits any dish 3 (200)" PATCH /dishes/3 "$STAFF" 200 '{"priceSantim":41000}'

# Role-only delete & collection filtering
check "Almaz cannot DELETE /orders/4 (403)" DELETE /orders/4 "$ALMAZ" 403
check "Courier cannot DELETE /orders/4 (403)" DELETE /orders/4 "$COURIER" 403
check "Staff DELETE /orders/4 (204)" DELETE /orders/4 "$STAFF" 204

echo "All 24 authorization matrix checks passed!"
