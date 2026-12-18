#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"
EMAIL="student-$(date +%s)@example.et"
PASS="StrongPass123!"

echo "1. Public /restaurants without token (expected 200)"
curl -s -o /dev/null -w "GET /restaurants -> %{http_code}\n" "$BASE_URL/restaurants"

echo "2. Protected /orders without token (expected 401)"
curl -s -o /dev/null -w "GET /orders (no token) -> %{http_code}\n" "$BASE_URL/orders"

echo "3. Register new customer (expected 201, no passwordHash)"
REG_BODY=$(curl -s -X POST "$BASE_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}")
echo "$REG_BODY"

echo "4. Duplicate register (expected 409)"
curl -s -o /dev/null -w "POST /auth/register (duplicate) -> %{http_code}\n" \
  -X POST "$BASE_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}"

echo "5. Login (expected 200 + accessToken & refreshToken)"
TOKENS=$(curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}")
ACCESS=$(node -e "const d=JSON.parse(process.argv[1]); console.log(d.accessToken)" "$TOKENS")
REFRESH=$(node -e "const d=JSON.parse(process.argv[1]); console.log(d.refreshToken)" "$TOKENS")

echo "6. GET /auth/me & GET /orders with valid Bearer token (expected 200)"
curl -s "$BASE_URL/auth/me" -H "Authorization: Bearer $ACCESS"
echo ""
curl -s -o /dev/null -w "GET /orders (with token) -> %{http_code}\n" \
  "$BASE_URL/orders" -H "Authorization: Bearer $ACCESS"

echo "7. Tamper payload (expected 401)"
TAMPERED=$(node -e "
const [h,p,s]=process.argv[1].split('.');
const flipped = p[0]==='A' ? 'B'+p.slice(1) : 'A'+p.slice(1);
console.log([h,flipped,s].join('.'));
" "$ACCESS")
curl -s -o /dev/null -w "GET /orders (tampered) -> %{http_code}\n" \
  "$BASE_URL/orders" -H "Authorization: Bearer $TAMPERED"

echo "8. Refresh tokens (expected 200 + rotated pair)"
NEW_TOKENS=$(curl -s -X POST "$BASE_URL/auth/refresh" \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}")
NEW_REFRESH=$(node -e "const d=JSON.parse(process.argv[1]); console.log(d.refreshToken)" "$NEW_TOKENS")
echo "Rotated refresh token received: ${#NEW_REFRESH} chars"

echo "9. Reuse old refresh token (expected 401)"
curl -s -o /dev/null -w "POST /auth/refresh (reused old) -> %{http_code}\n" \
  -X POST "$BASE_URL/auth/refresh" \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}"
