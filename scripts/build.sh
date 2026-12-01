#!/usr/bin/env bash
# Assemble the deployable site into dist/.
# The repo root stays as-is so GitHub Pages keeps working; Cloudflare
# deploys from dist/, which contains only the files the site actually needs.
set -euo pipefail

cd "$(dirname "$0")/.."

rm -rf dist
mkdir -p dist

cp ./*.html dist/
cp style.css script.js pay.js dist/
cp -R images dist/
# Build bookkeeping for the photo pipeline, not a site asset.
rm -f dist/images/work/manifest.json

# Crawler-facing files. These live at the site root and are easy to forget —
# without them the sitemap and favicon 404 even though they exist in the repo.
cp sitemap.xml robots.txt favicon.ico dist/

# Cloudflare reads this for permanent redirects from retired pages.
cp _redirects dist/
# Response headers, including the payment page's security policy.
cp _headers dist/

# Search-engine ownership proofs, if present. Each must stay reachable at the
# site root or the verification silently lapses later.
for proof in google*.html BingSiteAuth.xml; do
  [ -e "$proof" ] && cp "$proof" dist/
done

# Strip macOS metadata that can sneak into the image folder.
find dist -name '.DS_Store' -delete

echo "Built dist/ with $(find dist -type f | wc -l | tr -d ' ') files ($(du -sh dist | cut -f1))"
