#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
web_dist="$root/backend/internal/adapters/web/dist"

(cd "$root/frontend" && npm run build)
find "$web_dist" -mindepth 1 ! -name .gitkeep -delete
cp -R "$root/frontend/dist/." "$web_dist/"

cd "$root/backend"
CGO_ENABLED=0 GOOS="${GOOS:-linux}" GOARCH="${GOARCH:-amd64}" \
    go build -trimpath -ldflags='-s -w' -o "$root/trickster-server" ./cmd/server
echo "built $root/trickster-server"
