#!/usr/bin/env bash
# Stages the static Base Polygot Web App + Web Course Studio into `dist-web/`
# for deployment to Cloudflare Pages (`https://polygot-app.pages.dev/`).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="$ROOT/dist-web"

cd "$ROOT"

rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"

echo "→ Staging Base Polygot + Course Studio static assets into dist-web/..."
for f in index.html studio.html app.js styles.css privacy.html manifest.webmanifest sw.js; do
  if [ -f "$ROOT/$f" ]; then
    cp "$ROOT/$f" "$OUT_DIR/$f"
  fi
done
for d in assets courses src; do
  if [ -d "$ROOT/$d" ]; then
    cp -R "$ROOT/$d" "$OUT_DIR/$d"
  fi
done

echo "✓ Staged Base Polygot web bundle at $OUT_DIR"

if command -v npx >/dev/null 2>&1; then
  echo "→ Deploying to Cloudflare Pages (polygot-app.pages.dev)..."
  npx wrangler pages deploy "$OUT_DIR" --project-name=polygot-app --branch=main
else
  echo "ℹ Stage ready in dist-web/ (deploy via Cloudflare Pages Direct Upload or Wrangler)."
fi
