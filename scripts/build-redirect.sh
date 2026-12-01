#!/usr/bin/env bash
# Builds the redirect site published to the old GitHub Pages address.
#
# That address was the only public copy of this site for roughly 13 months, so
# it carries whatever search presence and inbound links exist. Rather than
# unpublishing it — which would 404 all of that — we publish a page per old URL
# that points at the same page on the real domain.
#
# GitHub Pages is static, so there is no server-side 301. The combination used
# here is the standard substitute: rel=canonical states where the page now
# lives, an instant meta refresh moves crawlers and browsers, and a JS replace
# makes it immediate for people. One file per old path means each old URL
# answers 200 and names its own counterpart — a catch-all 404.html could not,
# because GitHub serves it with a 404 status and no credit passes from that.
set -euo pipefail

cd "$(dirname "$0")/.."

SITE="https://grenterprisesllc.com"
OUT="redirect-site"

rm -rf "$OUT"
mkdir -p "$OUT"

emit() {               # emit <output-file> <destination-url>
  local file="$1" dest="$2"
  cat > "$OUT/$file" <<HTML
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GR Enterprises has moved</title>
  <link rel="canonical" href="${dest}">
  <meta http-equiv="refresh" content="0; url=${dest}">
  <script>location.replace("${dest}");</script>
  <style>
    body { font-family: system-ui, -apple-system, "Segoe UI", Arial, sans-serif;
           max-width: 34rem; margin: 15vh auto; padding: 0 1.25rem;
           line-height: 1.6; color: #14181d; }
    h1 { font-size: 1.4rem; margin: 0 0 .75rem; }
    a  { color: #004aad; }
    .tel { display: inline-block; margin-top: 1.25rem; font-weight: 600; }
  </style>
</head>
<body>
  <h1>This site has moved</h1>
  <p>GR Enterprises is now at <a href="${dest}">${dest}</a>.</p>
  <p>If you are not redirected automatically, follow the link above.</p>
  <p class="tel">Or call <a href="tel:+18282625593">(828)&nbsp;262-5593</a>.</p>
</body>
</html>
HTML
}

count=0
for page in *.html; do
  # 404.html is handled separately below; it is the catch-all, not a real page.
  [ "$page" = "404.html" ] && continue
  # Search-engine proof files are not pages.
  case "$page" in google*.html) continue ;; esac

  if [ "$page" = "index.html" ]; then
    emit "index.html" "$SITE/"
  else
    # The live site serves clean URLs and redirects the .html form to them,
    # so pointing at the .html path lands correctly either way.
    emit "$page" "$SITE/${page%.html}"
  fi
  count=$((count + 1))
done

# Retired pages no longer exist as files, so the loop above can't see them.
# Send each straight to the same destination the live site uses (_redirects),
# rather than to the live site's own redirect — one hop instead of two.
while read -r from to code; do
  case "$from" in ""|\#*) continue ;; esac
  case "$from" in *.html) ;; *) continue ;; esac
  page="${from#/}"
  [ -e "$OUT/$page" ] && continue
  emit "$page" "$SITE$to"
  count=$((count + 1))
done < _redirects

# Catch-all for any old path not covered above. GitHub serves this with a 404
# status, so it exists for people rather than for search engines.
emit "404.html" "$SITE/"

echo "Built $OUT/ with $count page redirects plus a catch-all ($(du -sh "$OUT" | cut -f1))"
