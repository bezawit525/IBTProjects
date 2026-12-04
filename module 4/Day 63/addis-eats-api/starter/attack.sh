#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"
ROOT_URL="${ROOT_URL:-http://localhost:3000}"

ALMAZ=$(curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"almaz@example.et","password":"password123"}' |
  node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); process.stdout.write(d.accessToken)")

echo "1. BOLA enumeration (GET /orders/2 as Almaz -> 404)"
curl -s -o /dev/null -w "Attack 1 -> %{http_code}\n" \
  -H "Authorization: Bearer $ALMAZ" "$BASE_URL/orders/2"

echo "2. Mass assignment (POST /auth/register with roles -> 400)"
curl -s -w "\nAttack 2 -> %{http_code}\n" -X POST "$BASE_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d @starter/bad-bodies/mass-assignment.json

echo "3. Six wrong logins in a row (6th -> 429 + Retry-After)"
for i in $(seq 1 6); do
  curl -s -D - -o /dev/null -w "Attempt $i -> %{http_code}\n" \
    -X POST "$BASE_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"dawit@example.et","password":"wrong-password"}' | grep -iE "retry-after|Attempt" || true
done

echo "4. Oversized 5 MB JSON body (-> 413)"
node -e "process.stdout.write(JSON.stringify({email:'big@example.et',password:'x'.repeat(5*1024*1024)}))" |
  curl -s -o /dev/null -w "Attack 4 -> %{http_code}\n" \
    -X POST "$BASE_URL/auth/register" \
    -H "Content-Type: application/json" --data-binary @-

echo "5. Broken function-level auth (DELETE /orders/1 as customer -> 403)"
curl -s -o /dev/null -w "Attack 5 -> %{http_code}\n" \
  -X DELETE "$BASE_URL/orders/1" -H "Authorization: Bearer $ALMAZ"

echo "6. Unauthenticated request (-> 401)"
curl -s -o /dev/null -w "Attack 6 -> %{http_code}\n" "$BASE_URL/orders"

echo "7. Expired/tampered token (-> 401)"
curl -s -o /dev/null -w "Attack 7 -> %{http_code}\n" \
  "$BASE_URL/orders" -H "Authorization: Bearer invalid.token.here"

echo "8. /docs in production (run with NODE_ENV=production -> 404)"
curl -s -o /dev/null -w "GET /docs -> %{http_code}\n" "$ROOT_URL/docs"

echo "9. CORS preflight from https://evil.example (no Allow-Origin header)"
curl -i -s -X OPTIONS "$BASE_URL/orders" \
  -H "Origin: https://evil.example" \
  -H "Access-Control-Request-Method: POST" | head -n 10

echo "10. Health check survives load (/health -> 200)"
curl -s -o /dev/null -w "GET /health -> %{http_code}\n" "$BASE_URL/health"
