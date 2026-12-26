#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3000/api/v1}"
ROOT_URL="${ROOT_URL:-http://127.0.0.1:3000}"

login() {
  local email="$1"
  curl -sf -X POST "$BASE_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"password123\"}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.accessToken);"
}

TOK_ALMAZ="$(login 'almaz@example.et')"
TOK_REST1="$(login 'restaurant@addiseats.et')"

echo "=== Attacks 1-10 (Day 63 Baseline Re-run) ==="
# 1: IDOR scan on orders/2 (owned by Dawit) -> 404
c1="$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $TOK_ALMAZ" "$BASE_URL/orders/2")"
test "$c1" -eq 404 && echo "PASS Attack 1: Stranger order stealth 404"

# 2: Privilege escalation on register -> 400
c2="$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/auth/register" -H 'Content-Type: application/json' -d '{"email":"esc@example.et","password":"Password123!","roles":["staff"]}')"
test "$c2" -eq 400 && echo "PASS Attack 2: Register roles mass-assignment rejected (400)"

# 3: Brute force login -> 429 on 6th attempt
for i in 1 2 3 4 5; do
  curl -s -o /dev/null -X POST "$BASE_URL/auth/login" -H 'Content-Type: application/json' -d '{"email":"almaz@example.et","password":"wrong"}'
done
c3="$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/auth/login" -H 'Content-Type: application/json' -d '{"email":"almaz@example.et","password":"wrong"}')"
test "$c3" -eq 429 && echo "PASS Attack 3: Login brute-force throttled (429)"

# 4: Oversized 1MB JSON body -> 413
c4="$(node -e "process.stdout.write(JSON.stringify({area:'Bole',pad:'a'.repeat(200000)}))" | curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/orders" -H "Authorization: Bearer $TOK_ALMAZ" -H 'Content-Type: application/json' --data-binary @-)"
test "$c4" -eq 413 && echo "PASS Attack 4: Oversized payload rejected (413)"

# 5: Customer DELETE /orders/1 -> 403
c5="$(curl -s -o /dev/null -w '%{http_code}' -X DELETE -H "Authorization: Bearer $TOK_ALMAZ" "$BASE_URL/orders/1")"
test "$c5" -eq 403 && echo "PASS Attack 5: Customer delete order blocked (403)"

# 6: Missing Authorization -> 401
c6="$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/orders")"
test "$c6" -eq 401 && echo "PASS Attack 6: Missing token blocked (401)"

# 7: Tampered JWT -> 401
c7="$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer ${TOK_ALMAZ}tampered" "$BASE_URL/orders")"
test "$c7" -eq 401 && echo "PASS Attack 7: Tampered JWT rejected (401)"

# 8: Swagger /docs hidden in production (404) + error envelope has no stack trace
if [[ "${NODE_ENV:-}" == "production" ]]; then
  c8_docs="$(curl -s -o /dev/null -w '%{http_code}' "$ROOT_URL/docs")"
  test "$c8_docs" -eq 404 && echo "PASS Attack 8: /docs returns 404 in production"
else
  c8="$(curl -s "$BASE_URL/orders/not-an-id")"
  echo "$c8" | grep -q '"statusCode":400' && ! echo "$c8" | grep -qi '"stack"' && echo "PASS Attack 8: Structured error without stack (set NODE_ENV=production to verify /docs 404)"
fi

# 9: Disallowed CORS preflight origin -> no Allow-Origin echo
c9="$(curl -sI -X OPTIONS -H 'Origin: https://evil.example' "$BASE_URL/health" | grep -i 'access-control-allow-origin' || true)"
test -z "$c9" && echo "PASS Attack 9: Unknown CORS origin rejected"

# 10: Prototype / extra nested property on order creation -> 400
c10="$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/orders" -H "Authorization: Bearer $TOK_ALMAZ" -H 'Content-Type: application/json' -d '{"area":"Bole","totalSantim":1,"lines":[{"dishId":1,"quantity":1}]}')"
test "$c10" -eq 400 && echo "PASS Attack 10: Order totalSantim mass assignment rejected (400)"

echo "=== Attacks 11-13 (Day 73 Capstone Additions) ==="
# 11: Restaurant #1 tries editing Yod Abyssinia dish #3 -> 403/404
c11="$(curl -s -o /dev/null -w '%{http_code}' -X PATCH "$BASE_URL/dishes/3" -H "Authorization: Bearer $TOK_REST1" -H 'Content-Type: application/json' -d '{"priceSantim":1000}')"
[[ "$c11" == "403" || "$c11" == "404" ]] && echo "PASS Attack 11: Cross-tenant dish edit rejected ($c11)"

# 12: Mass-assignment of restaurantId on PATCH /dishes/1 -> 400
c12="$(curl -s -o /dev/null -w '%{http_code}' -X PATCH "$BASE_URL/dishes/1" -H "Authorization: Bearer $TOK_REST1" -H 'Content-Type: application/json' -d '{"restaurantId":2}')"
test "$c12" -eq 400 && echo "PASS Attack 12: Dish restaurantId mass assignment rejected (400)"

# 13: Public menu enumeration 1..200 -> valid 200 or clean 404, zero 500s
fails=0
for i in $(seq 1 200); do
  code="$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/restaurants/$i/dishes")"
  if [[ "$code" != "200" && "$code" != "404" ]]; then
    fails=$((fails + 1))
  fi
done
test "$fails" -eq 0 && echo "PASS Attack 13: Enumeration /restaurants/1..200/dishes returned clean 200/404 with 0 server errors"
