#!/usr/bin/env bash
set -euo pipefail

# Starter 45-cell authorization matrix (9 routes x 5 roles).
# Fill EXPECTED status codes (200/201/401/403/404) based on DESIGN.md Section 3.
BASE_URL="${BASE_URL:-http://127.0.0.1:3000/api/v1}"

ROWS=(
  "GET:/restaurants:"
  "GET:/restaurants/1/dishes:"
  "PATCH:/dishes/1:{\"priceSantim\":35000}"
  "PATCH:/dishes/3:{\"priceSantim\":40000}"
  "POST:/dishes/1/description/draft:"
  "POST:/orders:{\"area\":\"Bole\",\"lines\":[{\"dishId\":1,\"quantity\":1}]}"
  "GET:/orders/2:"
  "PATCH:/orders/3/status:{\"status\":\"CANCELLED\"}"
  "GET:/orders/staff-only:"
)

ROLES=("customer" "courier" "restaurant" "staff" "none")

for row in "${ROWS[@]}"; do
  for role in "${ROLES[@]}"; do
    echo "TODO: check $row as [$role] -> expected ?"
  done
done
