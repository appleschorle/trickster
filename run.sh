#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

pids=()
cleanup() {
    for pid in "${pids[@]}"; do
        kill "$pid" 2>/dev/null || true
    done
}
trap cleanup EXIT INT TERM

(cd "$root/backend" && CGO_ENABLED=0 go run ./cmd/server) &
pids+=($!)

(cd "$root/frontend" && npm run dev -- --host) &
pids+=($!)

wait
