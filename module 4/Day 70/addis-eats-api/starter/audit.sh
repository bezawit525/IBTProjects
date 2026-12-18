#!/usr/bin/env bash
set -euo pipefail

echo "=== Addis Eats Capstone Audit Checks ==="
echo "1. process.env outside config.service.ts:"
grep -rn "process\.env" src/ | grep -v "config\.service\.ts" || echo "0 matches"
echo "2. forwardRef:"
grep -rn "forwardRef" src/ || echo "0 matches"
echo "3. console.(log|warn|error):"
grep -rnE "console\.(log|warn|error)" src/ || echo "0 matches"
echo "4. localhost in src/:"
grep -rn "localhost" src/ || echo "0 matches"
echo "5. ApiKeyGuard in src/:"
grep -rn "ApiKeyGuard" src/ || echo "0 matches"
