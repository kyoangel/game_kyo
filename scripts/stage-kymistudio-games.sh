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

for pair in "workspace:merge10" "workspace-merge10x:merge10x" "workspace-pixel-squad:pixel-squad"; do
  dir="${pair%%:*}"
  echo "[stage] legacy build $dir"
  (cd "$dir" && npm ci && npm run test:unit && npm run build)
done

echo "[stage] copy into $DEST"
# Keep repo metadata; replace all site content.
find "$DEST" -mindepth 1 -maxdepth 1 \
  ! -name .git ! -name README.md ! -name .gitignore ! -name _headers \
  ! -name 404.html ! -name sitemap.xml ! -name robots.txt \
  -exec rm -rf {} +
cp -R dist/site/. "$DEST/"
mkdir -p "$DEST/merge10" "$DEST/merge10x" "$DEST/pixel-squad"
cp -R workspace/dist/. "$DEST/merge10/"
cp -R workspace-merge10x/dist/. "$DEST/merge10x/"
cp -R workspace-pixel-squad/dist/. "$DEST/pixel-squad/"

# Hand-maintained 404.html: point it at the same site.css?v=<hash> as the lobby.
CSS_V="$(grep -o 'site.css?v=[0-9a-f]*' "$DEST/index.html" | head -1 | cut -d= -f2)"
if [ -n "$CSS_V" ] && [ -f "$DEST/404.html" ]; then
  perl -pi -e "s{/static/site\.css(\?v=[0-9a-f]*)?\"}{/static/site.css?v=$CSS_V\"}" "$DEST/404.html"
fi

{
  echo "game-factory commit: $(git rev-parse HEAD)"
  echo "game-factory branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "dirty: $(git status --porcelain | grep -q . && echo yes || echo no)"
  echo "built at: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "SITE_URL: $SITE_URL"
} > "$DEST/BUILD_INFO.txt"
echo "[stage] done"
