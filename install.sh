#!/usr/bin/env bash
# Installs the BlockTownClaude skill for Claude Code without the plugin system.
# usage: bash install.sh            -> ~/.claude/skills/blocktownclaude (personal)
#        bash install.sh --project  -> ./.claude/skills/blocktownclaude (current repo)
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ "${1:-}" = "--project" ]; then DEST="$(pwd)/.claude/skills/blocktownclaude"; else DEST="$HOME/.claude/skills/blocktownclaude"; fi
mkdir -p "$(dirname "$DEST")"
rm -rf "$DEST"
( cd "$HERE/skills/blocktownclaude" && tar --exclude=node_modules --exclude=out --exclude='public/audio/vo' --exclude='public/audio/music' --exclude='public/audio/sfx' --exclude='episodes/_*' -cf - . ) | ( mkdir -p "$DEST" && cd "$DEST" && tar -xf - )
echo "installed BlockTownClaude skill -> $DEST"
echo "restart Claude Code, then ask: \"make a BlockTown reel about <topic>\" or type /blocktownclaude"
