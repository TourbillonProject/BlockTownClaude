#!/usr/bin/env bash
# Creates a BlockTown video project from the template.
# usage: bash create-project.sh <target-folder>
set -euo pipefail
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${1:-blocktown-video}"
if [ -e "$TARGET" ] && [ -n "$(ls -A "$TARGET" 2>/dev/null)" ]; then
  echo "error: $TARGET exists and is not empty" >&2; exit 1
fi
command -v node >/dev/null || { echo "error: Node.js 18+ is required (https://nodejs.org)" >&2; exit 1; }
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 18 ] || { echo "error: Node 18+ required, found $(node -v)" >&2; exit 1; }
mkdir -p "$TARGET"
# copy template without build artifacts
( cd "$SKILL_DIR/template" && tar --exclude=node_modules --exclude=out --exclude='public/audio/vo' --exclude='public/audio/music' --exclude='public/audio/sfx' --exclude='episodes/_*' -cf - . ) | ( cd "$TARGET" && tar -xf - )
cd "$TARGET"
echo "installing dependencies (one time, ~1-2 min)..."
npm install --no-audit --no-fund --loglevel=error
npm run setup --silent
echo
echo "BlockTown project ready in: $(pwd)"
echo "next: write episodes/<slug>.json, then"
echo "  npm run validate -- episodes/<slug>.json"
echo "  npm run narrate  -- episodes/<slug>.json"
echo "  npm run stills   -- episodes/<slug>.json"
echo "  npm run render   -- episodes/<slug>.json"
