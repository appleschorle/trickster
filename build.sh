#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
web_dist="$root/backend/internal/adapters/web/dist"

version="${VERSION:-$(git -C "$root" describe --tags --always --dirty 2>/dev/null || echo dev)}"
(cd "$root/frontend" && VITE_VERSION="$version" npm run build)
find "$web_dist" -mindepth 1 ! -name .gitkeep -delete
cp -R "$root/frontend/dist/." "$web_dist/"

cd "$root/backend"
CGO_ENABLED=0 GOOS="${GOOS:-linux}" GOARCH="${GOARCH:-amd64}" \
    go build -trimpath -ldflags='-s -w' -o "$root/trickster-server" ./cmd/server
echo "built $root/trickster-server ($version)"
