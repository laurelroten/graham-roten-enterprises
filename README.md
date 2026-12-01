# GR Enterprises Website

This repository hosts the static website for **GR Enterprises** located in Boone, NC. The site is deployed to Cloudflare Workers and uses plain HTML, CSS and a small amount of JavaScript.

Live at **https://grenterprisesllc.com**

## Development

To view the site locally, simply open `index.html` in your browser. Edits to styling can be made in `style.css` and interactive behavior is located in `script.js`.

## Deployment

Deployment is manual, via Wrangler:

```bash
npm run cf:deploy
```

That runs `scripts/build.sh` to assemble `dist/` (site files only — no `node_modules`,
tests or docs), then deploys it to Cloudflare Workers. The Worker serves the static
assets and handles `POST /api/contact`.

Custom domains `grenterprisesllc.com` and `www.grenterprisesllc.com` are attached in
`wrangler.jsonc`; Cloudflare manages their DNS records.

### The old GitHub Pages address

`laurelroten.github.io/graham-roten-enterprises/` hosted this site from July 2025
until September 2026. It is not the site any more, and it is not unpublished
either — unpublishing would break every link and search result pointing at it.

`.github/workflows/pages-redirect.yml` publishes a redirect there on every push
to `main`: one page per old URL, each pointing at the matching page on
grenterprisesllc.com. Build it locally with:

```bash
./scripts/build-redirect.sh
```

That workflow never publishes site content. Cloudflare is the only deployment
target for the website itself.

## Photos

Job and equipment photos are classified in `scripts/photos.json`, processed with
`scripts/process-photos.mjs` (resize, WebP, metadata stripped) and placed with
`scripts/render-galleries.mjs`. See `CLAUDE.md` for the full steps.

## Future Work

A company logo will be added in a future update. The current site uses a text placeholder for the logo.
