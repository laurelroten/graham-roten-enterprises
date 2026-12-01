# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a static website for **GR Enterprises**, a construction and trucking services company located in Boone, NC. The site is designed for deployment to GitHub Pages and uses plain HTML, CSS, and minimal JavaScript.

## Development Commands

### Local Development
```bash
# Start local server (Python method)
npm run serve

# Alternative Node.js server
npm run serve:node

# Or manually with Python
python -m http.server 8080

# Or with Node.js serve package
npx serve -s . -l 8080
```

### Testing
```bash
# Run all Playwright tests
npm test

# Run tests with browser UI visible
npm run test:headed

# Run tests with Playwright UI
npm run test:ui

# Debug tests
npm run test:debug

# Show test report
npm run test:report
```

## Architecture & Structure

### Core Files
- **index.html** - Main homepage with all primary content sections
- **style.css** - All styles using CSS custom properties for theming
- **script.js** - JavaScript for navigation, forms, and Stripe payment integration
- **Service Pages** - One page per service on GR's own list, in his order:
  commercial-site-work, grading, excavating, land-clearing, gravel-stone
  ("Material & Aggregate Delivery"), equipment-transport ("Heavy Equipment
  Mobilization"). Filenames predate the current names; they are kept so
  existing links and search results hold
- **work.html** - Every job and equipment photo, filterable

### Site Structure
The website follows a single-page application pattern with the main page containing:
- Hero section with company branding
- Statistics showcase (years experience, loads delivered, etc.)
- Services grid (his six services) and a Hauling section (dump truck and road tractor hauling)
- Equipment showcase with image galleries
- Projects gallery showing recent work
- About section with company information
- Payment section with Stripe integration (demo mode)
- Contact form and information
- Footer

### Service Pages
Each service has a dedicated page following consistent structure:
- Service-specific hero section
- Detailed service information
- Feature lists
- Customer testimonials
- Service statistics
- Call-to-action sections
- Image galleries

### Styling Architecture
- Uses CSS custom properties (variables) for consistent theming
- Responsive design with mobile-first approach
- Grid and flexbox layouts throughout
- Hover effects and transitions for interactive elements
- The look is taken from GR's business card, which the client chose as the
  reference. Palette (sampled from the card, defined in `:root`): navy accent
  `#0b3d86`, deep navy `#0e2341`, slate `#546987`, charcoal `#323232`, mist
  greys `#eeeded`/`#e3e3e3`/`#cbcacb`. No orange — the old orange gradient was
  removed because it isn't on the card
- Card front (slate deepening to navy) = hero and dark bands; card back (white,
  misty greys, navy square bullets) = body sections
- h1/h2 are bold, uppercase, widely tracked, as on the card. Montserrat
  throughout; Allison is used only for the script "Enterprises" in the hero
  logo lockup (loaded on index.html only)
- The layered ridgelines with spruce trees are generated SVGs:
  `node scripts/make-ridges.mjs` writes `images/ridges-{hero,footer,light}.svg`

### JavaScript Features
- Mobile navigation toggle
- Smooth scrolling for anchor links
- Stripe payment form integration (currently in demo mode)
- Form validation and submission handling
- Dynamic navbar styling on scroll

## Testing Structure

Tests are organized in `/tests/` directory using Playwright:
- **homepage.spec.js** - Tests for main page functionality, navigation, sections
- **service-pages.spec.js** - Tests for individual service pages
- **forms.spec.js** - Tests for contact and payment forms
- **test-utils.js** - Shared testing utilities

Test configuration in `playwright.config.js` includes:
- Multi-browser testing (Chrome, Firefox, Safari, Edge)
- Mobile device testing (Chrome Mobile, Safari Mobile)
- Automatic local server startup
- Screenshot and video capture on failures
- CI-specific configurations

## Photos

Job and equipment photos run through a small pipeline. To add or change photos:

1. Put the originals in a folder (they are not committed — only processed
   versions are).
2. Add an entry per photo to `scripts/photos.json`: `kind` (job | equipment),
   `status`, `service` (matches a service page filename), `caption`, `alt`.
   `featured: n` puts it on the homepage in that order. Phone screenshots need
   `"crop": "screenshot"`; sideways photos need `"rotate": 90|180|270`;
   `"trim"` shaves edges (fractions). `"exclude"` keeps a photo off the site
   with a reason.
3. `node scripts/process-photos.mjs "/path/to/originals"` — writes WebP at 800
   and 1600 wide to `images/work/`, strips all metadata (including GPS).
4. `node scripts/render-galleries.mjs` — fills the marker blocks in the HTML
   (homepage featured grids, `work.html`, each service page gallery and hero).
   Safe to re-run; it only rewrites content between markers.

Do not hand-edit HTML between `<!-- gallery:... -->` markers; it is regenerated.

## Retired pages

heavy-hauling, residential, septic, site-preparation, welding and
equipment-services were removed in December 2026 because they are not on GR's
list of services. `_redirects` (read by Cloudflare) sends each with a 301 to
the closest page that is, and `scripts/build-redirect.sh` points the old GitHub
Pages copies at the same destinations. Only list services GR has confirmed.

## Bill payments (Square)

`pay.html` takes card payments for bills; it is not linked from the nav yet.

- Browser: `pay.js` loads Square's Web Payments SDK, which draws the card
  field in a Square-hosted frame and returns a one-time token. Card numbers
  never reach this site
- Server: `src/payments.js` (`POST /api/pay`) validates the amount, invoice,
  name and email, checks Cloudflare Turnstile if configured, then charges the
  token through Square's Payments API with the secret access token
- `GET /api/pay/config` gives the page Square's public IDs. With any setting
  missing, `ready` is false and the page shows "call us" instead of a form
- Settings are `vars` in `wrangler.jsonc` (public). Secrets are set with
  `npx wrangler secret put SQUARE_ACCESS_TOKEN` and `TURNSTILE_SECRET`; for
  local testing they go in `.dev.vars`, which is gitignored. Never commit them
- `SQUARE_ENVIRONMENT` is `sandbox` (test cards, no real money) or
  `production`. The access token must come from the same environment
- `_headers` sends the Content Security Policy Square requires, on `/pay`
  only. It lists both sandbox and production hosts. A strict CSP blocks
  inline handlers, which is why no page uses `onclick=""`
- If Square's reply never arrives, the customer is told to check for a
  receipt before retrying — the card may already have been charged
- `SQUARE_API_BASE` exists only to point the charge at a local mock in tests

## Development Guidelines

### File Organization
- All images stored in `/images/` directory
- Service pages follow naming convention: `{service-name}.html`
- Single CSS file for all styles to minimize HTTP requests
- Single JavaScript file for all interactive functionality

### Content Management
- Contact email: grahamroten@gmail.com (interim — see TODO.md)
- Company location: Boone, North Carolina
- All service content is statically defined in HTML
- Image assets are referenced relatively from `/images/` folder

### Payment Integration
- Stripe integration is currently in demo mode
- Uses test publishable key in script.js (line 7)
- Payment form simulates processing without actual transactions
- Real integration requires backend API for payment intent creation

### Responsive Design
- Mobile breakpoints: 768px and 480px
- Navigation collapses to hamburger menu on mobile
- Grid layouts adjust for different screen sizes
- Images and text scale appropriately

## Deployment

- Deployed to Cloudflare Workers as a static-asset Worker with a small fetch handler
- Live at https://grenterprisesllc.com (and www), configured in `wrangler.jsonc`
- Deploy with `npm run cf:deploy` — this is manual, not triggered by pushes
- `scripts/build.sh` assembles `dist/` first, so repo tooling is never uploaded.
  Pointing Wrangler at the repo root instead uploads ~2700 files; a `.assetsignore`
  was tried and is not honoured
- `src/index.js` handles `POST /api/contact`; all other paths are served as assets
- Cloudflare is the only deploy target for the website itself

### The GitHub Pages address is a redirect, not the site

`laurelroten.github.io/graham-roten-enterprises/` was the only public copy from
July 2025 until September 2026, so it holds whatever inbound links and search
presence exist. It is not unpublished — that would 404 all of it. Instead
`.github/workflows/pages-redirect.yml` publishes `scripts/build-redirect.sh`
output there: one page per old URL, each with a `rel=canonical` and an instant
meta refresh to the matching page on grenterprisesllc.com.

- Do not put site content in that workflow; it only ever publishes redirects
- GitHub Pages must stay enabled, with Source set to GitHub Actions
- A catch-all `404.html` exists for people, but GitHub serves it with a 404
  status, so no search credit passes through it — that is why there is one
  real file per known path

## Important Notes

- Stripe integration requires actual keys for production use
- All forms currently use JavaScript alerts for demo purposes
- No backend API currently exists for form submissions
- Images are optimized for web but could benefit from WebP conversion
- Consider adding meta tags for SEO optimization in future updates