#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cd "$root/backend"
unformatted="$(gofmt -l .)"
if [ -n "$unformatted" ]; then
    echo "Run gofmt -w on:"
    echo "$unformatted"
    exit 1
fi
go vet ./...
go test "$@" ./...

cd "$root/frontend"
npm run lint
npm run build
