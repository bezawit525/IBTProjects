#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"

login() {
  curl -s -X POST "$BASE_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"password123\"}" |
    node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); process.stdout.write(d.accessToken)"
}

RESTAURANT=$(login "restaurant@addiseats.et")
ALMAZ=$(login "almaz@example.et")

check() {
  local label="$1" expected="$2"
  shift 2
  local code
  code=$(curl -s -o /dev/null -w "%{http_code}" "$@")
  echo "[$code == $expected] $label"
  [ "$code" = "$expected" ]
}

check "1. Valid JPEG to own restaurant -> 201" 201 \
  -X POST "$BASE_URL/restaurants/1/image" -H "Authorization: Bearer $RESTAURANT" -F "file=@starter/fixtures/real.jpg;type=image/jpeg"

check "2. Valid PNG to own dish -> 201" 201 \
  -X POST "$BASE_URL/dishes/1/image" -H "Authorization: Bearer $RESTAURANT" -F "file=@starter/fixtures/real.png;type=image/png"

check "3. Over 2 MB image -> 413" 413 \
  -X POST "$BASE_URL/restaurants/1/image" -H "Authorization: Bearer $RESTAURANT" -F "file=@starter/fixtures/huge-3mb.jpg;type=image/jpeg"

check "4. Customer role refused before bytes -> 403" 403 \
  -X POST "$BASE_URL/restaurants/1/image" -H "Authorization: Bearer $ALMAZ" -F "file=@starter/fixtures/real.jpg;type=image/jpeg"

check "5. Other restaurant refused -> 403" 403 \
  -X POST "$BASE_URL/restaurants/2/image" -H "Authorization: Bearer $RESTAURANT" -F "file=@starter/fixtures/real.jpg;type=image/jpeg"

check "6. No file at all -> 400" 400 \
  -X POST "$BASE_URL/restaurants/1/image" -H "Authorization: Bearer $RESTAURANT"

check "7. Wrong field name -> 400" 400 \
  -X POST "$BASE_URL/restaurants/1/image" -H "Authorization: Bearer $RESTAURANT" -F "wrongfield=@starter/fixtures/real.jpg;type=image/jpeg"

check "8. PDF renamed to .jpg -> 422" 422 \
  -X POST "$BASE_URL/restaurants/1/image" -H "Authorization: Bearer $RESTAURANT" -F "file=@starter/fixtures/fake-pdf.jpg;type=image/jpeg"

check "9. PHP shell renamed to .jpg -> 422" 422 \
  -X POST "$BASE_URL/restaurants/1/image" -H "Authorization: Bearer $RESTAURANT" -F "file=@starter/fixtures/shell.php.jpg;type=image/jpeg"

echo "All 9 upload matrix checks passed!"
