#!/usr/bin/env node
/**
 * Turns the original job and equipment photos into web-ready images.
 *
 *   node scripts/process-photos.mjs "/path/to/Website Photos"
 *
 * Reads scripts/photos.json, and for every photo not marked `exclude`:
 *   - applies `rotate` for photos stored sideways
 *   - with crop: "screenshot", trims the black bars and iOS home indicator
 *     from a phone screenshot down to the photo inside it
 *   - writes two WebP sizes to images/work/: <id>-1600.webp and <id>-800.webp
 *   - strips all metadata (EXIF, including any GPS position) — sharp's default
 *
 * Writes images/work/manifest.json with the output dimensions, which
 * scripts/render-galleries.mjs uses for width/height attributes.
 *
 * The originals live outside the repo; only the processed images are committed.
 */
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.argv[2];
if (!SRC || !fs.existsSync(SRC)) {
  console.error("usage: node scripts/process-photos.mjs <folder of original photos>");
  process.exit(1);
}
const OUT = path.join(ROOT, "images", "work");
const { photos } = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "photos.json"), "utf8"));
const SIZES = [1600, 800];

/**
 * Find the photo inside a phone screenshot. Black bars and smooth gradients
 * are near-uniform across a row; photo rows vary a lot. The home indicator is
 * a short high-variance run of its own, so take the LONGEST run of busy rows.
 */
async function screenshotBox(img) {
  const { data, info } = await img.clone().greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const busy = (get, len, count) => {
    const flags = [];
    for (let i = 0; i < count; i++) {
      let sum = 0, sq = 0;
      for (let j = 0; j < len; j++) { const v = get(i, j); sum += v; sq += v * v; }
      const mean = sum / len;
      flags.push(Math.sqrt(Math.max(0, sq / len - mean * mean)) > 12);
    }
    let best = [0, count - 1], start = -1;
    for (let i = 0; i <= count; i++) {
      if (i < count && flags[i]) { if (start < 0) start = i; }
      else if (start >= 0) {
        if (i - 1 - start > best[1] - best[0] || best[1] - best[0] === count - 1) best = [start, i - 1];
        start = -1;
      }
    }
    return best;
  };
  const [top, bottom] = busy((y, x) => data[y * width + x], width, height);
  const [left, right] = busy((x, y) => data[(top + y) * width + x], bottom - top + 1, width);
  const inset = 4; // shave the anti-aliased edge where photo meets bar
  return {
    left: left + inset,
    top: top + inset,
    width: Math.max(1, right - left + 1 - inset * 2),
    height: Math.max(1, bottom - top + 1 - inset * 2),
  };
}

fs.mkdirSync(OUT, { recursive: true });
const manifest = {};
let done = 0, skipped = 0;

for (const p of photos) {
  if (p.exclude) { skipped++; continue; }
  const src = path.join(SRC, p.file);
  if (!fs.existsSync(src)) { console.error(`missing source: ${p.file}`); process.exitCode = 1; continue; }

  // Rotate first, then work out any crop on the upright image.
  let img = sharp(src).rotate(p.rotate || 0);
  img = sharp(await img.toBuffer());
  if (p.crop === "screenshot") {
    const box = await screenshotBox(img);
    img = sharp(await img.extract(box).toBuffer());
  }
  // trim: fractions to shave off each edge, for things like a finger in frame.
  if (p.trim) {
    const m = await img.metadata();
    const t = { left: 0, right: 0, top: 0, bottom: 0, ...p.trim };
    const left = Math.round(m.width * t.left), top = Math.round(m.height * t.top);
    img = sharp(await img.extract({
      left, top,
      width: m.width - left - Math.round(m.width * t.right),
      height: m.height - top - Math.round(m.height * t.bottom),
    }).toBuffer());
  }

  const meta = await img.metadata();
  const out = {};
  for (const size of SIZES) {
    const file = `${p.id}-${size}.webp`;
    const info = await img.clone()
      // Bounded by width (height up to 1.5x), not a square: a portrait photo
      // sized to fit a 1600 square is only ~900px wide, which goes soft when
      // it's cropped to fill a wide page header.
      .resize({ width: size, height: Math.round(size * 1.5), fit: "inside", withoutEnlargement: true })
      .webp({ quality: size >= 1600 ? 72 : 70, effort: 6 })
      .toFile(path.join(OUT, file));
    out[size] = { file, width: info.width, height: info.height, bytes: info.size };
  }
  manifest[p.id] = { source: p.file, width: meta.width, height: meta.height, sizes: out };
  done++;
}

fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
const total = Object.values(manifest).reduce((n, m) => n + m.sizes[1600].bytes + m.sizes[800].bytes, 0);
console.log(`processed ${done}, excluded ${skipped}, ${(total / 1024 / 1024).toFixed(1)} MB written to images/work/`);
