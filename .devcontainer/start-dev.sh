#!/usr/bin/env bash
set -euo pipefail

# Start the in-memory demo API used by this repository.
node mock/server.mjs > /tmp/fixeh-mock.log 2>&1 &
MOCK_PID=$!

cleanup() {
  kill "$MOCK_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# Wait until the mock API is ready before starting Next.js.
ready=0
for attempt in $(seq 1 30); do
  if curl --silent --fail http://127.0.0.1:4100/health >/dev/null; then
    ready=1
    break
  fi
  sleep 1
done

if [ "$ready" -ne 1 ]; then
  echo "Fixeh mock API did not start. Log:"
  cat /tmp/fixeh-mock.log
  exit 1
fi

echo "Fixeh demo API is ready at http://127.0.0.1:4100"
API_BASE_URL=http://127.0.0.1:4100 npm run dev -- --hostname 0.0.0.0
