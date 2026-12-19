#!/usr/bin/env bash
# The iteration gate: backend, frontend, end-to-end and Docker checks.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== Frontend build (with test hooks for end-to-end)"
(cd frontend && npm ci && NEXT_PUBLIC_TEST_HOOKS=1 npm run build)

echo "== Backend: lint and tests (including safety cases)"
(cd backend && uv run ruff check && uv run ruff format --check && uv run pytest)

echo "== Frontend: typecheck and unit tests"
(cd frontend && npm run typecheck && npm test)

echo "== End-to-end (Chromium and WebKit)"
(cd frontend && npx playwright test)

echo "== Docker: build and health check in the built container"
docker build -t doodle-tales-test .
docker rm -f doodle-tales-test >/dev/null 2>&1 || true
docker run -d --name doodle-tales-test -p 8001:8000 doodle-tales-test >/dev/null
trap 'docker rm -f doodle-tales-test >/dev/null 2>&1 || true' EXIT
for _ in $(seq 1 30); do
  if curl -fs http://localhost:8001/api/health | grep -q '"db":"ok"'; then
    break
  fi
  sleep 1
done
curl -fs http://localhost:8001/api/health | grep -q '"db":"ok"'
echo "Docker health check passed"

echo "ALL CHECKS PASSED"
