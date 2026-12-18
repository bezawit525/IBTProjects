#!/usr/bin/env bash
set -euo pipefail

# Lists every controller prefix and @Get/@Post/@Patch/@Delete/@Put route handler in src/
echo "=== Controller Route Inventory ==="
find src -name '*.controller.ts' -o -name 'maintenance.service.ts' | sort | while read -r file; do
  echo ""
  echo "--- $file ---"
  grep -nE '@Controller|@(Get|Post|Patch|Delete|Put)\(|@Public|@Roles' "$file" || true
done
