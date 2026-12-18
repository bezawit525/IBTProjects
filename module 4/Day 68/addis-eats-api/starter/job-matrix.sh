#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"
STAFF_TOKEN="${STAFF_TOKEN:-}"

echo "== 1. Health baseline =="
curl -s -o /dev/null -w "health=%{http_code} time=%{time_total}s\n" "${BASE_URL}/health"

echo "== 2. Blocking report (contrast lag spike) =="
curl -s -H "Authorization: Bearer ${STAFF_TOKEN}" "${BASE_URL}/reports/blocking" | head -c 200; echo ""

echo "== 3. Worker CSV report (non-blocking loop) =="
curl -s -H "Authorization: Bearer ${STAFF_TOKEN}" "${BASE_URL}/reports/csv-worker" | head -c 200; echo ""

echo "== 4. Trigger orphan sweep job =="
curl -s -X POST -H "Authorization: Bearer ${STAFF_TOKEN}" "${BASE_URL}/maintenance/sweep-orphans"
echo ""
