#!/usr/bin/env node
/**
 * Generates the layered mountain-ridge graphics taken from the business card:
 * misty ridgelines stepping from light to dark, with a spruce treeline on the
 * nearest ridge.
 *
 *   node scripts/make-ridges.mjs
 *
 * Output (committed): images/ridges-hero.svg, images/ridges-footer.svg.
 * Deterministic — a fixed seed means re-running produces identical files.
 *
 * Blue Ridge mountains are old and rounded, so the ridgelines are sums of
 * low-frequency sine waves rather than jagged noise.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const W = 1600, H = 240, STEP = 8;

function rng(seed) { // mulberry32
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;

function ridge(rand, base, amp) {
  const waves = [0.0021, 0.0047, 0.0113].map((f, i) => ({
    f: f * (0.85 + rand() * 0.3),
    p: rand() * Math.PI * 2,
    a: amp * [1, 0.45, 0.18][i],
  }));
  const pts = [];
  for (let x = 0; x <= W; x += STEP) {
    let y = base;
    for (const w of waves) y -= Math.sin(x * w.f + w.p) * w.a;
    pts.push([x, y]);
  }
  return pts;
}

function ridgePath(pts) {
  return `M0 ${H} ` + pts.map(([x, y]) => `L${x} ${r1(y)}`).join(" ") + ` L${W} ${H}Z`;
}

/** A narrow spruce: three stacked tiers, widest at the bottom. */
function spruce(x, groundY, h) {
  const w = h * 0.36, tiers = 3;
  let d = "";
  for (let i = 0; i < tiers; i++) {
    const tierBase = groundY - (h * i) / (tiers + 0.6);
    const tierW = w * (1 - i * 0.24);
    const tierTop = tierBase - h * 0.52;
    d += `M${r1(x - tierW / 2)} ${r1(tierBase)}L${r1(x)} ${r1(tierTop)}L${r1(x + tierW / 2)} ${r1(tierBase)}Z`;
  }
  // a sliver of trunk so the tree sits into the slope rather than floating
  d += `M${r1(x - h * 0.03)} ${r1(groundY + 4)}L${r1(x - h * 0.03)} ${r1(groundY - 2)}L${r1(x + h * 0.03)} ${r1(groundY - 2)}L${r1(x + h * 0.03)} ${r1(groundY + 4)}Z`;
  return d;
}

function treeline(rand, pts, { from, density, minH, maxH }) {
  const yAt = (x) => {
    const i = Math.min(pts.length - 2, Math.max(0, Math.floor(x / STEP)));
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  };
  let d = "";
  for (let x = from * W; x < W + 20; ) {
    // Trees thicken and grow toward the right edge, as on the card. Placement
    // is probabilistic so the line thins out gradually instead of starting at
    // a hard edge, and leaves the occasional gap in the dense part.
    const t = Math.min(1, (x / W - from) / (1 - from));
    const h = minH + rand() * (maxH - minH) * (0.35 + 0.65 * t);
    if (rand() < 0.12 + 0.88 * t ** 1.6) d += spruce(x, yAt(Math.min(x, W)) + 3, h);
    x += (h * 0.2 + rand() * h * 0.34) / density;
  }
  return d;
}

function build({ seed, layers, file }) {
  const rand = rng(seed);
  let body = "";
  // Each layer is drawn with its own treeline (if any) before the next, nearer
  // layer covers it — so back-row trees sit behind the nearer ridge, as in mist.
  for (const L of layers) {
    const pts = ridge(rand, L.base, L.amp);
    body += `<path fill="${L.fill}" d="${ridgePath(pts)}"/>`;
    if (L.trees) body += `<path fill="${L.fill}" d="${treeline(rand, pts, L.trees)}"/>`;
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">` +
    body + `</svg>\n`;
  fs.writeFileSync(path.join(ROOT, "images", file), svg);
  console.log(`${file}: ${(svg.length / 1024).toFixed(1)} KB`);
}

// Hero: card front. Mist over the tinted photo, deepening to the navy of the
// stats band that follows, so the ridges flow straight into it.
build({
  seed: 1986,
  file: "ridges-hero.svg",
  layers: [
    { base: 92,  amp: 46, fill: "rgba(238,237,237,0.10)" },
    { base: 128, amp: 40, fill: "rgba(84,105,135,0.55)" },
    { base: 160, amp: 30, fill: "rgba(52,72,102,0.85)",
      trees: { from: 0.2, density: 1.1, minH: 12, maxH: 30 } },
    { base: 198, amp: 20, fill: "#0e2341",
      trees: { from: 0.34, density: 1.0, minH: 18, maxH: 62 } },
  ],
});

// Footer: card back into card front. The card-back greys step down through
// slate to the footer's navy.
build({
  seed: 2024,
  file: "ridges-footer.svg",
  layers: [
    { base: 104, amp: 44, fill: "#e3e3e3" },
    { base: 136, amp: 36, fill: "#cbcfd6" },
    { base: 164, amp: 28, fill: "#8a9ab1",
      trees: { from: 0.25, density: 1.1, minH: 10, maxH: 28 } },
    { base: 198, amp: 20, fill: "#0e2341",
      trees: { from: 0.4, density: 1.0, minH: 16, maxH: 56 } },
  ],
});

// Service and gallery page heroes: these flow into a white section, so this is
// the card back — grey mist over the photo, grey trees, and a white nearest
// ridge that becomes the page itself.
build({
  seed: 2112,
  file: "ridges-light.svg",
  layers: [
    { base: 100, amp: 44, fill: "rgba(255,255,255,0.12)" },
    { base: 134, amp: 36, fill: "rgba(238,237,237,0.40)" },
    { base: 168, amp: 26, fill: "#cfd3da",
      trees: { from: 0.3, density: 1.0, minH: 14, maxH: 48 } },
    { base: 204, amp: 16, fill: "#ffffff" },
  ],
});
