# TODO

Things worth doing, not yet done. Roughly in value order.

## Blocked on a decision

- **Contact form delivery backend.** The form is written, tested and hidden
  (commented out in `index.html`). Cloudflare Email Sending needs the Workers
  Paid plan ($5/mo); the free alternative is proxying to Web3Forms from the
  existing Worker. Until one is chosen the form stays off the page.
- **Contact email is a personal Gmail address.** Now `grahamroten@gmail.com`,
  which is deliverable and owned — an improvement on the previous
  `info@grahamroten.com`, which belonged to an unrelated site. Still worth
  moving to `info@grenterprisesllc.com`: it matches the domain and reads as a
  business rather than a person. Cloudflare Email *Routing* is free on the
  current plan and forwards to any inbox, including this one. Set the mailbox
  up before changing the link, or mail silently drops.

## SEO

On-page work (titles, descriptions, structured data, service area, footer
links) is done; `SEO-KEYWORDS.md` has the keyword map. What is left is off
the site and needs GR:

- **Google Business Profile.** The biggest lever for "near me" and map-pack
  searches. Claim it, set the categories and service area in
  `SEO-KEYWORDS.md`, and ask customers for reviews there.
- **Real customer reviews.** The invented ones were removed from the service
  pages in December 2026. Real, named ones can go back in the sidebar
  (`.customer-testimonial` styles are kept); never put reviews in structured
  data unless they are real.
- **More towns.** Add any further towns GR confirms to `areaServed` and the
  Service Areas paragraphs.

## Performance

- **Image weight.** 836 KB total. The two logo PNGs are the largest files on
  the site — `logo.png` at 227 KB and `Logo-transparent.png` at 110 KB —
  despite displaying at 40–50 px. Resize and convert to WebP.

## Testing

- **Firefox and WebKit have never run.** `playwright.config.js` defines both,
  but only Chromium is installed locally, so all testing so far has been
  Chromium desktop + Mobile Chrome. Install the others and check.
- **12 skipped tests.** The Payment Form suite and the homepage payment test
  cover a section that no longer exists — delete them if billing is not coming
  back. The Contact Form suite and keyboard-navigation test should be
  re-enabled with the form.

## Housekeeping

- **`.DS_Store` is tracked.** It shows up modified in every `git status` and
  every diff. Needs `git rm --cached .DS_Store` plus a `.gitignore` entry.
- **GitHub Pages is still serving a copy.** The deploy workflow was removed, so
  it no longer updates, but the old site stays live until Pages is disabled in
  the repository settings.
