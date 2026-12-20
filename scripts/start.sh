#!/usr/bin/env bash
# Build the Docker image and start Doodle Tales on http://localhost:$PORT (PORT defaults to 8000).
set -euo pipefail
cd "$(dirname "$0")/.."

IMAGE=doodle-tales
CONTAINER=doodle-tales

docker build -t "$IMAGE" .
docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
ENV_ARGS=()
[ -f .env ] && ENV_ARGS=(--env-file .env)
PORT="${PORT:-8000}"
docker run -d --name "$CONTAINER" -p "$PORT:$PORT" -e "PORT=$PORT" "${ENV_ARGS[@]}" "$IMAGE" >/dev/null

for _ in $(seq 1 30); do
  if curl -fs "http://localhost:$PORT/api/health" >/dev/null 2>&1; then
    echo "Doodle Tales is running at http://localhost:$PORT"
    exit 0
  fi
  sleep 1
done
echo "Doodle Tales did not become healthy. Logs:" >&2
docker logs "$CONTAINER" >&2
exit 1
