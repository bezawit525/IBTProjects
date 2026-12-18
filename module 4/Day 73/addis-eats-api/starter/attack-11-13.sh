#!/usr/bin/env bash
set -euo pipefail

# Starter skeleton for Day 73 Attacks 11-13 (extend from scripts/attack.sh)
BASE_URL="${BASE_URL:-http://127.0.0.1:3000/api/v1}"

echo "TODO Attack 11: restaurant #1 PATCH /dishes/3 -> expect 403 or 404"
echo "TODO Attack 12: PATCH /dishes/1 with {\"restaurantId\": 2} -> expect 400"
echo "TODO Attack 13: loop /restaurants/1..200/dishes -> assert 0 responses >= 500"
