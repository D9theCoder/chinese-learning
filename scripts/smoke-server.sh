#!/usr/bin/env bash
# Starts the app ("start" or "dev") and fails unless the main pages and the corpus API answer.
set -euo pipefail
port="${PORT:-3120}"
# setsid gives the server its own process group, so its child processes stop with it.
setsid bun run "$1" --port "$port" &
server=$!
trap 'kill -- "-$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT
curl -sf -o /dev/null --retry 60 --retry-delay 1 --retry-connrefused --max-time 120 "http://127.0.0.1:$port/"
for path in / /express "/api/corpus/search?q=ni"; do
  curl -sf -o /dev/null --max-time 120 "http://127.0.0.1:$port$path"
  echo "$1 $path ok"
done
