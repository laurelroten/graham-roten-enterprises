#!/usr/bin/env node
/**
 * Places the processed photos into the site's HTML.
 *
 *   node scripts/render-galleries.mjs
 *
 * Reads scripts/photos.json (classification) and images/work/manifest.json
 * (dimensions, written by process-photos.mjs), then fills marker blocks:
 *
 *   index.html     <!-- gallery:featured-job -->        featured job photos
 *                  <!-- gallery:featured-equipment -->  featured equipment
 *                  <!-- photo:about:<id> -->            single about photo
 *   work.html      <!-- gallery:all -->                 every photo, filterable
 *   <service>.html <!-- gallery:service -->             photos for that service,
 *                  and the hero background via --hero-image
 *
 * Everything between a marker and its closing marker is regenerated, so this
 * is safe to re-run after changing photos.json. A service page with no
 * matching photos keeps whatever it already had.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const { photos: all } = JSON.parse(read("scripts/photos.json"));
const manifest = JSON.parse(read("images/work/manifest.json"));

const photos = all.filter((p) => !p.exclude && manifest[p.id]);
const missing = all.filter((p) => !p.exclude && !manifest[p.id]);
if (missing.length) {
  console.error("not processed yet — run process-photos.mjs:", missing.map((p) => p.file).join(", "));
  process.exit(1);
}

const LABEL = {
  "heavy-hauling": "Heavy Hauling",
  "gravel-stone": "Gravel & Stone",
  "site-preparation": "Site Preparation",
  "residential": "Residential",
  "equipment-transport": "Equipment Transport",
  "septic": "Septic",
  "welding": "Welding",
  "equipment-services": "Equipment",
  "excavating": "Excavating",
  "grading": "Grading",
  "land-clearing": "Land Clearing",
  "commercial-site-work": "Commercial",
};

// When a service has few photos of its own, borrow from closely related work.
const RELATED = {
  "site-preparation": ["grading", "land-clearing", "excavating"],
  "septic": ["excavating", "site-preparation"],
  "excavating": ["site-preparation", "grading"],
  "land-clearing": ["site-preparation", "grading"],
  "gravel-stone": ["heavy-hauling"],
  "equipment-transport": ["heavy-hauling"],
  "equipment-services": ["equipment-transport", "heavy-hauling"],
};
// Service galleries are three across, so show full rows: 3 or 6.
const ROW = 3, SERVICE_MAX = 6;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const src = (id, size) => `images/work/${manifest[id].sizes[size].file}`;
const isLandscape = (p) => manifest[p.id].width > manifest[p.id].height;
// srcset width descriptors must be the file's real pixel width: a portrait
// photo's "800" rendition is only ~600px wide, and claiming 800w makes the
// browser pick the wrong file.
const srcset = (id) => [800, 1600].map((n) => `${src(id, n)} ${manifest[id].sizes[n].width}w`).join(", ");
const byFeatured = (a, b) => (a.featured ?? 99) - (b.featured ?? 99);

function tile(p, group, { sizes, tag = true }) {
  const small = manifest[p.id].sizes[800];
  const label = LABEL[p.service];
  const tagHtml = tag && label
    ? ` <a class="work-tile-tag" href="${p.service}.html">${esc(label)}</a>`
    : "";
  return `<figure class="work-tile" data-kind="${p.kind}">
          <a class="work-tile-link" href="${src(p.id, 1600)}" data-lightbox="${group}" data-caption="${esc(p.caption)}">
            <img src="${src(p.id, 800)}" srcset="${srcset(p.id)}" sizes="${sizes}" width="${small.width}" height="${small.height}" alt="${esc(p.alt)}" loading="lazy" decoding="async">
          </a>
          <figcaption><span class="work-tile-caption">${esc(p.caption)}</span>${tagHtml}</figcaption>
        </figure>`;
}

function grid(list, group, cls, opts) {
  return `<div class="work-grid ${cls}">
        ${list.map((p) => tile(p, group, opts)).join("\n        ")}
      </div>`;
}

function fill(file, marker, html) {
  const full = path.join(ROOT, file);
  let s = fs.readFileSync(full, "utf8");
  const open = `<!-- ${marker} -->`;
  const closeName = marker.split(":").slice(0, 2).join(":");
  const re = new RegExp(`(<!-- ${marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} -->)[\\s\\S]*?(<!-- /${closeName} -->)`);
  if (!re.test(s)) throw new Error(`${file}: marker ${open} not found`);
  const indent = (s.match(new RegExp(`\\n([ \\t]*)<!-- ${marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} -->`)) || [, "      "])[1];
  s = s.replace(re, `$1\n${indent}${html}\n${indent}$2`);
  fs.writeFileSync(full, s);
}

const jobs = photos.filter((p) => p.kind === "job");
const equipment = photos.filter((p) => p.kind === "equipment");
const ordered = (list) => [...list.filter((p) => p.featured).sort(byFeatured), ...list.filter((p) => !p.featured)];

// ---- homepage ----------------------------------------------------------------
const THIRDS = "(max-width: 768px) 100vw, (max-width: 1100px) 50vw, 380px";
fill("index.html", "gallery:featured-job",
  grid(jobs.filter((p) => p.featured).sort(byFeatured), "featured-job", "work-grid--featured", { sizes: THIRDS }));
fill("index.html", "gallery:featured-equipment",
  grid(equipment.filter((p) => p.featured).sort(byFeatured), "featured-equipment", "work-grid--fleet", { sizes: THIRDS }));

{
  const s = read("index.html");
  const m = s.match(/<!-- photo:about:([a-z0-9-]+) -->/);
  if (m) {
    const p = photos.find((x) => x.id === m[1]);
    if (!p) throw new Error(`about photo ${m[1]} not in photos.json`);
    const small = manifest[p.id].sizes[800];
    fill("index.html", `photo:about:${p.id}`,
      `<img src="${src(p.id, 800)}" srcset="${srcset(p.id)}" sizes="(max-width: 900px) 100vw, 560px" width="${small.width}" height="${small.height}" alt="${esc(p.alt)}" loading="lazy" decoding="async" />`);
  }
}

// ---- gallery page ------------------------------------------------------------
fill("work.html", "gallery:all",
  grid([...ordered(jobs), ...ordered(equipment)], "all", "work-grid--all", { sizes: THIRDS }));

// ---- service pages -----------------------------------------------------------
const report = [];
for (const service of Object.keys(LABEL)) {
  const file = `${service}.html`;
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  const own = ordered(photos.filter((p) => p.service === service));
  let list = [...own.filter((p) => p.kind === "job"), ...own.filter((p) => p.kind === "equipment")];
  // Top up to a full row from related work, then trim any partial row.
  const target = Math.min(SERVICE_MAX, Math.ceil(Math.max(list.length, 1) / ROW) * ROW);
  for (const rel of RELATED[service] || []) {
    for (const p of ordered(photos.filter((x) => x.service === rel))) {
      if (list.length >= target) break;
      if (!list.includes(p)) list.push(p);
    }
  }
  list = list.slice(0, SERVICE_MAX);
  if (list.length > ROW) list = list.slice(0, Math.floor(list.length / ROW) * ROW);
  if (!list.length) { report.push(`${service}: no photos, left as is`); continue; }

  fill(file, "gallery:service", grid(list, "service", "work-grid--service", { sizes: THIRDS, tag: false }));

  // Hero: this service's own work first — a relevant photo cropped to a strip
  // beats a well-proportioned photo of different work. Landscape breaks ties.
  const ownJobs = own.filter((p) => p.kind === "job");
  const hero = ownJobs.find(isLandscape) || ownJobs[0] || own.find(isLandscape) || own[0] || list.find(isLandscape) || list[0];
  const full = path.join(ROOT, file);
  let s = fs.readFileSync(full, "utf8");
  s = s.replace(/<section class="service-hero"[^>]*>/, `<section class="service-hero" style="--hero-image: url('${src(hero.id, 1600)}')">`);
  fs.writeFileSync(full, s);
  report.push(`${service}: ${list.length} photos (${own.length} own), hero ${hero.id}`);
}

// The gallery page hero.
{
  const full = path.join(ROOT, "work.html");
  let s = fs.readFileSync(full, "utf8");
  s = s.replace(/<section class="service-hero"[^>]*>/, `<section class="service-hero" style="--hero-image: url('${src("valley-foundation-excavation", 1600)}')">`);
  fs.writeFileSync(full, s);
}

console.log(`homepage: ${jobs.filter((p) => p.featured).length} featured jobs, ${equipment.filter((p) => p.featured).length} featured equipment`);
console.log(`work.html: ${photos.length} photos (${jobs.length} job, ${equipment.length} equipment)`);
for (const line of report) console.log("  " + line);
