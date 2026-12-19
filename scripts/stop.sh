#!/usr/bin/env bash
# Stop and remove the Doodle Tales container.
set -euo pipefail
docker rm -f doodle-tales >/dev/null 2>&1 || true
echo "Doodle Tales stopped."
