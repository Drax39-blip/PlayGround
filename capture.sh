#!/usr/bin/env bash
set -uo pipefail

cd "$(dirname "$0")"

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact URL to capture}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the screenshot output directory}"

mkdir -p "$CAPTURE_DIR"

RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"
export CAPTURE_URL CAPTURE_DIR
export CAPTURE_STRICT="${CAPTURE_STRICT:-1}"

echo "[capture] CAPTURE_URL=$CAPTURE_URL"
echo "[capture] CAPTURE_DIR=$CAPTURE_DIR"
/usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
status=$?

if (( status == 75 )) || (( status == 1 )) || (( status == 0 )); then
  exit "$status"
fi

# Unexpected browser wrapper failures are infrastructure failures unless they are
# definitively raised as script/rendering defects by the capture runtime.
exit 75
