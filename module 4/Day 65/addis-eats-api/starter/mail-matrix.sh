#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"

ALMAZ=$(curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"almaz@example.et","password":"password123"}' |
  node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); process.stdout.write(d.accessToken)")

echo "1. Place order -> 201 + rendered HTML & TXT in ./tmp/mail"
ORDER=$(curl -s -w "\nHTTP %{http_code}\n" -X POST "$BASE_URL/orders" \
  -H "Authorization: Bearer $ALMAZ" \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Almaz","area":"Bole","phone":"0912345678","lines":[{"dishId":1,"quantity":1}]}')
echo "$ORDER"

echo "2. Check ./tmp/mail files exist"
ls -la ./tmp/mail

echo "3. Check ./tmp is in .gitignore"
grep -E '^tmp/?$' .gitignore

echo "4. Run e2e suite (proves broken mailer -> 201, idempotency, masking, plain text)"
npm run test:e2e
