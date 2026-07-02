#!/bin/bash
# Builds the StartAB Windows desktop app and its setup wizard from any
# Linux/macOS machine (no Windows needed):
#
#   build/StartAB.exe        single-file app (UI + applier)
#   build/StartAB-Setup.exe  standard per-user installer (NSIS)
#
# Requirements: node+npm, Go 1.22+, makensis (apt install nsis),
# python3 + Pillow only if build/startab.ico needs regenerating.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> Building UI"
npm run build:standalone

echo "==> Embedding UI into the Go server"
cp dist/StartAB.html internal/server/ui.html

echo "==> Running Go tests"
go test ./...

if [ ! -f build/startab.ico ]; then
  echo "==> Generating icon"
  mkdir -p build
  python3 scripts/make-icon.py
fi

echo "==> Embedding icon resource"
go run github.com/akavel/rsrc@v0.10.2 -ico build/startab.ico -o cmd/startab/rsrc_windows_amd64.syso

echo "==> Cross-compiling StartAB.exe"
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H=windowsgui" -o build/StartAB.exe ./cmd/startab

echo "==> Building installer"
makensis installer/startab.nsi

ls -lh build/StartAB.exe build/StartAB-Setup.exe
echo "Done."
