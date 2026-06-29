#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

echo "======================================"
echo " GestionCo — Tests unitaires Phase 1-9"
echo "======================================"

cd "$ROOT_DIR"

echo ""
echo "► Tests Backend (pytest)..."
docker compose -f docker-compose.test.yml run --rm backend-test
BACKEND_EXIT=$?

echo ""
echo "► Tests Frontend (vitest)..."
docker compose -f docker-compose.test.yml run --rm frontend-test
FRONTEND_EXIT=$?

echo ""
if [ $BACKEND_EXIT -eq 0 ] && [ $FRONTEND_EXIT -eq 0 ]; then
  echo "✅ Tous les tests passent."
  exit 0
else
  echo "❌ Des tests ont échoué."
  exit 1
fi
