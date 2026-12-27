#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PROJECT_DIR="$(pwd -P)"
DIST_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"
DEPLOYMENT_OUTPUT="${RUNNER_TEMP:-/home/runner/work/_temp}/omgithub-web/deployment-output.json"

run_timed() {
  echo "[start] $*"
  /usr/bin/time -p "$@"
}

mkdir -p "$(dirname "$DEPLOYMENT_OUTPUT")"

run_timed npm install --prefer-offline --no-audit --no-fund

# Static build: copy the app and all local Three.js package files needed by import maps/modules.
run_timed bash -c '
  set -e
  rm -rf "$1"
  mkdir -p "$1/node_modules/three/build"
  cp index.html app.js styles.css animation-clips.js "$1"/
  cp -a node_modules/three/build/. "$1/node_modules/three/build/"
' _ "$DIST_DIR"

/usr/bin/printf '{"project":"%s","directory":"%s"}' "$PROJECT_DIR" "$DIST_DIR" > "$DEPLOYMENT_OUTPUT"
echo "[start] deployment: $DEPLOYMENT_OUTPUT"

run_timed python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$DIST_DIR"
