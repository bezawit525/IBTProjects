#!/usr/bin/env bash
set -euo pipefail

echo "=== Day 74 Final Pre-Demo Gate ==="
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run seed
echo "=== Checking empty DESIGN.md Section 7 ==="
awk '/^## 7 Known divergences/,0' DESIGN.md
