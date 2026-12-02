# Search keywords

Which searches each page is meant to win, and where those words are used.
Only GR's confirmed services are targeted, and only places already named on
the site as places he works. Add a town here and to the pages only after he
confirms he takes jobs there.

## Places

Primary: **Boone, NC**. Secondary: Blowing Rock, Banner Elk, Valle Crucis,
Sugar Mountain, West Jefferson, the High Country, and Watauga, Avery, Ashe
and Wilkes counties (all confirmed by GR, December 2026).

Searchers mostly type "near me" or "Boone NC". Google answers "near me" from
the Google Business Profile, not the website (see "Off the site" below).

## Page by page

| Page | Main keyword | Supporting keywords |
| --- | --- | --- |
| `/` | excavating contractor Boone NC | grading, land clearing, site work, hauling Boone NC; dump truck hauling; High Country contractor |
| `/commercial-site-work` | commercial site work Boone NC | site development, site prep contractor, parking lot / access road construction, utility trenching |
| `/grading` | grading contractor Boone NC | land grading, GPS grading, driveway grading, road grading, site leveling, drainage grading, finish grading |
| `/excavating` | excavating contractor Boone NC | excavation company, foundation / basement excavation, utility trenching, pond digging, rock removal |
| `/land-clearing` | land clearing Boone NC | lot clearing, tree and brush clearing, stump removal, right-of-way clearing |
| `/gravel-stone` | gravel delivery Boone NC | stone / aggregate delivery, topsoil delivery, fill dirt delivery, sand delivery, dump truck hauling, debris haul-off |
| `/equipment-transport` | heavy equipment hauling Boone NC | equipment transport, equipment mobilization, detach trailer, flatbed / walking floor / dry van hauling |
| `/work` | (supports the others) | job photos for each service |

## Where they are used

- `<title>`: main keyword + "Boone, NC" + brand, under ~65 characters
- Meta description: main and supporting keywords, a second town, phone number
- `<h1>`: the service name + "in Boone, NC"
- "Service Areas" paragraph: every town above, plus the two counties
- Structured data: `GeneralContractor` with `areaServed` on every page;
  each service page also has a `Service` and a `BreadcrumbList`
- Footer: a link to every service page from every page, by service name

## Off the site (the bigger wins for local search)

1. **Google Business Profile.** Claim/verify it, category "Excavating
   contractor" (secondary: Grading contractor, Land clearing, Trucking
   company, Gravel supplier), service area = the places above, hours Mon–Fri
   7–5, same phone number, website link, photos from `images/work/`.
   Address: 5509 US Hwy 421 South, Boone, NC, written exactly as on the
   site.
2. **Real reviews** on that profile. Ask recent customers. The site's
   placeholder reviews were removed; only real, named ones go back.
3. **Same name, phone and town everywhere**: Bing Places, Apple Business
   Connect, Facebook, the Boone Area Chamber of Commerce, Yelp.
4. **Google Search Console** is verified (`googlef33269f91605a128.html`).
   Resubmit `sitemap.xml` after changes.

## Settled with GR

- GPS grading: confirmed, so the grading page keeps it.
- "Lowboy": not confirmed for the detach trailer, so it is not used.
- Towns: West Jefferson, Ashe County and Wilkes County added. Ask before
  adding any other town (Wilkesboro, Newland, Lenoir, ...).

## Waiting on GR

- Which aggregates he hauls by name (#57 stone, crusher run / ABC, rip rap,
  washed stone, ...) and any minimum load. People search those names; add
  them to "What We Deliver" on `/gravel-stone` once confirmed.
