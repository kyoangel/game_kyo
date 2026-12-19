#!/usr/bin/env bash
# Clean build of games.kymistudio.tw from source and copy into the deploy repo.
# Usage: scripts/stage-kymistudio-games.sh <dest-dir>   (e.g. ../kymistudio-games)
# Never builds from gh-pages. Run from any directory; Node 24 expected.
set -euo pipefail

DEST="${1:?usage: $0 <dest-dir>}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$DEST"
DEST="$(cd "$DEST" && pwd)"
export SITE_URL="https://games.kymistudio.tw/"

cd "$ROOT"
echo "[stage] node $(node -v)"

echo "[stage] platform build (lobby + new games)"
npm ci
npm run build:site

echo "[stage] legacy build workspace"
(cd workspace && npm ci && npm run test:unit && npm run build)

PUBLIC="$DEST/public"
echo "[stage] copy into $PUBLIC"
mkdir -p "$PUBLIC"
# Mirror the lobby, search-index.json, games and static assets together.
# Fail before staging if the public index is missing or empty.
test -s dist/site/search-index.json
rsync -a --delete --exclude='/404.html' --exclude='/_headers' \
  --exclude='/sitemap.xml' --exclude='/robots.txt' --exclude='/_redirects' --exclude='/prototype' dist/site/ "$PUBLIC/"
mkdir -p "$PUBLIC/merge10"
cp -R workspace/dist/. "$PUBLIC/merge10/"

# Technical prototypes (not in the lobby, noindex): /prototype/<name>/ ships the playable files only.
for proto in prototypes/*/; do
  name="$(basename "$proto")"
  mkdir -p "$PUBLIC/prototype/$name"
  rsync -a --delete --exclude='/test' --exclude='/scripts' --exclude='/node_modules' --exclude='README.md' "$proto" "$PUBLIC/prototype/$name/"
done

node scripts/stage-game-analytics.ts "$PUBLIC"

# Hand-maintained 404.html: point it at the same site.css?v=<hash> as the lobby.
CSS_V="$(grep -o 'site.css?v=[0-9a-f]*' "$PUBLIC/index.html" | head -1 | cut -d= -f2)"
if [ -n "$CSS_V" ] && [ -f "$PUBLIC/404.html" ]; then
  perl -pi -e "s{/static/site\.css(\?v=[0-9a-f]*)?\"}{/static/site.css?v=$CSS_V\"}" "$PUBLIC/404.html"
fi

{
  echo "game-factory commit: $(git rev-parse HEAD)"
  echo "game-factory branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "dirty: $(git status --porcelain | grep -q . && echo yes || echo no)"
  echo "built at: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "SITE_URL: $SITE_URL"
} > "$DEST/BUILD_INFO.txt"
echo "[stage] done"
