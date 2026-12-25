#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact URL to capture}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the screenshot output directory}"

mkdir -p "$CAPTURE_DIR"

# Screenshot infrastructure should classify navigation/browser failures as temporary (75).
# Rendering or script defects from this wrapper or an intentionally strict capture are exit 1.
if [[ -z "${RUNTIME_DIR:-}" ]]; then
  RUNTIME_DIR="/home/runner/work/_temp/omgithub-runtime"
fi

export CAPTURE_URL CAPTURE_DIR
export CAPTURE_STRICT="${CAPTURE_STRICT:-1}"

echo "[capture] CAPTURE_URL=$CAPTURE_URL"
echo "[capture] CAPTURE_DIR=$CAPTURE_DIR"
/usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
