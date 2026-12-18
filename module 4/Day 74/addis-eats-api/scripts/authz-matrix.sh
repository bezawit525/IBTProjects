#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3000/api/v1}"

login() {
  local email="$1"
  curl -sf -X POST "$BASE_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"password123\"}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(d.accessToken);"
}

TOK_CUSTOMER="$(login 'almaz@example.et')"
TOK_COURIER="$(login 'courier@addiseats.et')"
TOK_RESTAURANT="$(login 'restaurant@addiseats.et')"
TOK_STAFF="$(login 'staff@addiseats.et')"
TOK_NONE=""

PASS=0
FAIL=0

check() {
  local label="$1" method="$2" path="$3" tok="$4" body="$5" expected="$6"
  local args=(-s -o /dev/null -w '%{http_code}' -X "$method")
  if [[ -n "$tok" ]]; then
    args+=(-H "Authorization: Bearer $tok")
  fi
  if [[ -n "$body" ]]; then
    args+=(-H "Content-Type: application/json" -d "$body")
  fi
  local got
  got="$(curl "${args[@]}" "$BASE_URL$path")"
  if [[ "$got" == "$expected" ]]; then
    PASS=$((PASS + 1))
    printf "PASS %-52s %s == %s\n" "$label" "$got" "$expected"
  else
    FAIL=$((FAIL + 1))
    printf "FAIL %-52s got %s expected %s\n" "$label" "$got" "$expected"
  fi
}

# 9 routes x 5 roles = 45 cells
check "GET /restaurants [customer]" GET "/restaurants" "$TOK_CUSTOMER" "" "200"
check "GET /restaurants [courier]" GET "/restaurants" "$TOK_COURIER" "" "200"
check "GET /restaurants [restaurant]" GET "/restaurants" "$TOK_RESTAURANT" "" "200"
check "GET /restaurants [staff]" GET "/restaurants" "$TOK_STAFF" "" "200"
check "GET /restaurants [none]" GET "/restaurants" "$TOK_NONE" "" "200"

check "GET /restaurants/1/dishes [customer]" GET "/restaurants/1/dishes" "$TOK_CUSTOMER" "" "200"
check "GET /restaurants/1/dishes [courier]" GET "/restaurants/1/dishes" "$TOK_COURIER" "" "200"
check "GET /restaurants/1/dishes [restaurant]" GET "/restaurants/1/dishes" "$TOK_RESTAURANT" "" "200"
check "GET /restaurants/1/dishes [staff]" GET "/restaurants/1/dishes" "$TOK_STAFF" "" "200"
check "GET /restaurants/1/dishes [none]" GET "/restaurants/1/dishes" "$TOK_NONE" "" "200"

check "PATCH /dishes/1 own [customer]" PATCH "/dishes/1" "$TOK_CUSTOMER" '{"priceSantim":35000}' "403"
check "PATCH /dishes/1 own [courier]" PATCH "/dishes/1" "$TOK_COURIER" '{"priceSantim":35000}' "403"
check "PATCH /dishes/1 own [restaurant]" PATCH "/dishes/1" "$TOK_RESTAURANT" '{"priceSantim":35000}' "200"
check "PATCH /dishes/1 own [staff]" PATCH "/dishes/1" "$TOK_STAFF" '{"priceSantim":35000}' "200"
check "PATCH /dishes/1 own [none]" PATCH "/dishes/1" "$TOK_NONE" '{"priceSantim":35000}' "401"

check "PATCH /dishes/3 foreign [customer]" PATCH "/dishes/3" "$TOK_CUSTOMER" '{"priceSantim":40000}' "403"
check "PATCH /dishes/3 foreign [courier]" PATCH "/dishes/3" "$TOK_COURIER" '{"priceSantim":40000}' "403"
check "PATCH /dishes/3 foreign [restaurant]" PATCH "/dishes/3" "$TOK_RESTAURANT" '{"priceSantim":40000}' "403"
check "PATCH /dishes/3 foreign [staff]" PATCH "/dishes/3" "$TOK_STAFF" '{"priceSantim":40000}' "200"
check "PATCH /dishes/3 foreign [none]" PATCH "/dishes/3" "$TOK_NONE" '{"priceSantim":40000}' "401"

check "POST /dishes/1/description/draft [customer]" POST "/dishes/1/description/draft" "$TOK_CUSTOMER" "" "403"
check "POST /dishes/1/description/draft [courier]" POST "/dishes/1/description/draft" "$TOK_COURIER" "" "403"
check "POST /dishes/1/description/draft [restaurant]" POST "/dishes/1/description/draft" "$TOK_RESTAURANT" "" "201"
check "POST /dishes/1/description/draft [staff]" POST "/dishes/1/description/draft" "$TOK_STAFF" "" "201"
check "POST /dishes/1/description/draft [none]" POST "/dishes/1/description/draft" "$TOK_NONE" "" "401"

check "POST /orders [customer]" POST "/orders" "$TOK_CUSTOMER" '{"area":"Bole","lines":[{"dishId":1,"quantity":1}]}' "201"
check "POST /orders [courier]" POST "/orders" "$TOK_COURIER" '{"area":"Bole","lines":[{"dishId":1,"quantity":1}]}' "403"
check "POST /orders [restaurant]" POST "/orders" "$TOK_RESTAURANT" '{"area":"Bole","lines":[{"dishId":1,"quantity":1}]}' "403"
check "POST /orders [staff]" POST "/orders" "$TOK_STAFF" '{"area":"Bole","lines":[{"dishId":1,"quantity":1}]}' "201"
check "POST /orders [none]" POST "/orders" "$TOK_NONE" '{"area":"Bole","lines":[{"dishId":1,"quantity":1}]}' "401"

check "GET /orders/2 Dawit order [customer Almaz]" GET "/orders/2" "$TOK_CUSTOMER" "" "404"
check "GET /orders/2 Dawit order [courier]" GET "/orders/2" "$TOK_COURIER" "" "200"
check "GET /orders/2 Dawit order [restaurant #1]" GET "/orders/2" "$TOK_RESTAURANT" "" "404"
check "GET /orders/2 Dawit order [staff]" GET "/orders/2" "$TOK_STAFF" "" "200"
check "GET /orders/2 Dawit order [none]" GET "/orders/2" "$TOK_NONE" "" "401"

check "PATCH /orders/3/status CANCELLED [customer]" PATCH "/orders/3/status" "$TOK_CUSTOMER" '{"status":"CANCELLED"}' "403"
check "PATCH /orders/3/status CANCELLED [courier]" PATCH "/orders/3/status" "$TOK_COURIER" '{"status":"CANCELLED"}' "403"
check "PATCH /orders/3/status CANCELLED [restaurant]" PATCH "/orders/3/status" "$TOK_RESTAURANT" '{"status":"CANCELLED"}' "403"
check "PATCH /orders/3/status CANCELLED [none]" PATCH "/orders/3/status" "$TOK_NONE" '{"status":"CANCELLED"}' "401"
check "PATCH /orders/3/status CANCELLED [staff]" PATCH "/orders/3/status" "$TOK_STAFF" '{"status":"CANCELLED"}' "200"

check "GET /orders/staff-only [customer]" GET "/orders/staff-only" "$TOK_CUSTOMER" "" "403"
check "GET /orders/staff-only [courier]" GET "/orders/staff-only" "$TOK_COURIER" "" "403"
check "GET /orders/staff-only [restaurant]" GET "/orders/staff-only" "$TOK_RESTAURANT" "" "403"
check "GET /orders/staff-only [staff]" GET "/orders/staff-only" "$TOK_STAFF" "" "200"
check "GET /orders/staff-only [none]" GET "/orders/staff-only" "$TOK_NONE" "" "401"

echo "Matrix Result: $PASS passed, $FAIL failed (total $((PASS + FAIL)))"
test "$FAIL" -eq 0
