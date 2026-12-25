#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

command -v gcc >/dev/null || export CGO_ENABLED=0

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
if command -v prettier >/dev/null; then
    prettier --check .
else
    npx --yes prettier@3.9.10 --check .
fi
npm run lint
npm test
npm run build
