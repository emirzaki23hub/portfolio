/**
 * Build-time generators for the ride's scenery (Jakarta at dusk): repeating tiles drawn as
 * SVG, which src/pages/scene/[tile].webp.ts saves as bitmaps. They have to be
 * bitmaps: Safari redraws a vector background on every frame it moves, which
 * held the ride at 25 fps. A seeded PRNG keeps the city the same across builds.
 */
import { createHash } from "node:crypto";
import { cityArt } from "./city";
import { gearSvgs, sprites } from "./pixelsvg";

function prng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** Mid-distance blocks at dusk: warm plum against the low sun, the first
 * windows lit. Tile: 1600 × 420. */
function buildings(seed = 7): string {
  const r = prng(seed);
  const W = 1600;
  const H = 420;
  let x = 0;
  let out = "";
  const bodies = ["#3d1f3f", "#432243", "#381c3a", "#4a2647"];
  while (x < W) {
    const w = Math.min(Math.round(70 + r() * 120), W - x); // the last one ends with the tile
    const h = Math.round(150 + r() * 250);
    const y = H - h;
    const fill = bodies[Math.floor(r() * bodies.length)];
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
    // the low sun catches the top edge of each roof
    out += `<rect x="${x}" y="${y}" width="${w}" height="3" fill="#e9876a" opacity="0.55"/>`;
    if (r() > 0.7) out += `<rect x="${x + w / 2 - 1}" y="${y - 24}" width="2" height="24" fill="${fill}"/><circle cx="${x + w / 2}" cy="${y - 26}" r="2.5" fill="#ff5a4a"/>`;
    const cols = Math.max(2, Math.floor((w - 16) / 16));
    const rows = Math.floor((h - 24) / 22);
    for (let c = 0; c < cols; c++) {
      for (let k = 0; k < rows; k++) {
        const roll = r();
        if (roll < 0.72) continue;
        const color = roll > 0.95 ? "#ffe3c2" : "#ffc777";
        const op = (0.3 + r() * 0.55).toFixed(2);
        out += `<rect x="${x + 10 + c * 16}" y="${y + 14 + k * 22}" width="8" height="11" rx="1" fill="${color}" opacity="${op}"/>`;
      }
    }
    x += w + Math.round(r() * 14);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`;
}

/** Far skyline: towers in the haze of the sunset, a rose silhouette. Tile: 1600 × 360. */
function skyline(seed = 21): string {
  const r = prng(seed);
  const W = 1600;
  const H = 360;
  let x = 0;
  let out = "";
  while (x < W) {
    const w = Math.min(Math.round(40 + r() * 90), W - x);
    const h = Math.round(120 + r() * 230);
    const y = H - h;
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#b0577a" opacity="0.85"/>`;
    if (r() > 0.5) out += `<rect x="${x + 4}" y="${y}" width="${w - 8}" height="3" fill="#e07c84"/>`;
    for (let k = 0; k < 4; k++) {
      if (r() > 0.65) out += `<rect x="${x + 6 + r() * (w - 14)}" y="${y + 10 + r() * (h - 20)}" width="4" height="5" fill="#ffd08a" opacity="0.4"/>`;
    }
    x += w + Math.round(r() * 30);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`;
}

/** Street lamp, just switched on for the evening. Tile: 640 × 420, lamp at the left. */
function lamps(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
    <defs>
      <radialGradient id="g" cx="0.5" cy="0" r="1">
        <stop offset="0" stop-color="#ffd08a" stop-opacity="0.26"/>
        <stop offset="1" stop-color="#ffd08a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <polygon points="118,64 40,420 230,420" fill="url(#g)"/>
    <rect x="36" y="40" width="7" height="380" fill="#3a2140"/>
    <path d="M40 44 C40 24 70 22 110 52" stroke="#3a2140" stroke-width="6" fill="none"/>
    <rect x="100" y="50" width="34" height="10" rx="4" fill="#57365c"/>
    <rect x="104" y="58" width="26" height="5" rx="2" fill="#ffe7b8"/>
  </svg>`;
}

/** How far the clouds are drawn past both sides of their tile: a blur that ends at the edge
 * would leave a seam there. The bitmap is cut to the tile (src/pages/scene/). */
const CLOUD_BLEED = 40;

/** Long flat clouds, lit pink and gold from below by the setting sun. Tile: 1800 × 420. */
function clouds(seed = 3): string {
  const r = prng(seed);
  const W = 1800;
  let out = "";
  for (let i = 0; i < 13; i++) {
    const y = 110 + r() * 260; // clear of the header
    const w = 160 + r() * 420;
    const h = 7 + r() * 13;
    const x = r() * W;
    // lower clouds are nearer the sun: warmer and brighter
    const low = y / 360;
    const top = low > 0.55 ? "#ffb48a" : low > 0.3 ? "#e98a94" : "#a8618f";
    const op = (0.28 + low * 0.4 + r() * 0.12).toFixed(2);
    for (const dx of [0, -W, W]) {
      const cx = x + dx;
      if (cx + w < -CLOUD_BLEED || cx > W + CLOUD_BLEED) continue;
      out += `<rect x="${cx.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(h / 2).toFixed(1)}" fill="${top}" opacity="${op}"/>`;
      out += `<rect x="${(cx + w * 0.12).toFixed(1)}" y="${(y + h * 0.62).toFixed(1)}" width="${(w * 0.7).toFixed(1)}" height="${(h * 0.38).toFixed(1)}" rx="${(h * 0.19).toFixed(1)}" fill="#ffd9a8" opacity="${(+op * 0.8).toFixed(2)}"/>`;
    }
  }
  // soft edges: drawn here, at build time, so the browser only moves a bitmap
  const all = W + 2 * CLOUD_BLEED;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${all}" height="420" viewBox="${-CLOUD_BLEED} 0 ${all} 420"><defs><filter id="soft" x="-10%" y="-200%" width="120%" height="500%"><feGaussianBlur stdDeviation="5"/></filter></defs><g filter="url(#soft)">${out}</g></svg>`;
}

/** Rain, for when it rains in Jakarta (src/scripts/weather.ts): pale streaks
 * slanting along (-1, 4), the way the layer falls, so the tile repeats without
 * a seam both ways. Tile: 240 × 240. */
function rain(seed = 5): string {
  const r = prng(seed);
  const S = 240;
  const [ux, uy] = [-1 / Math.sqrt(17), 4 / Math.sqrt(17)];
  let out = "";
  for (let i = 0; i < 30; i++) {
    const x = r() * S;
    const y = r() * S;
    const len = 14 + r() * 18;
    const attrs = `stroke="#e8eeff" stroke-opacity="${(0.22 + r() * 0.36).toFixed(2)}" stroke-width="${(1 + r() * 0.7).toFixed(1)}" stroke-linecap="round"`;
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        const [x0, y0, x1, y1] = [x + ox, y + oy, x + ox + ux * len, y + oy + uy * len];
        if (Math.max(x0, x1) < -2 || Math.min(x0, x1) > S + 2 || Math.max(y0, y1) < -2 || Math.min(y0, y1) > S + 2) continue;
        out += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" ${attrs}/>`;
      }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${out}</svg>`;
}

/** The wet road: each street lamp shining in the asphalt, a broken streak of
 * light under its head. Same period as the lamps tile (640 wide, lamp head at
 * 117), drawn for the road's height. Tile: 640 × 220. */
function puddles(seed = 9): string {
  const r = prng(seed);
  let out = `<ellipse cx="117" cy="26" rx="70" ry="12" fill="#ffd08a" opacity="0.14"/>`;
  for (let k = 0; k < 15; k++) {
    const w = 30 - k * 1.1 + r() * 12;
    const x = 117 - w / 2 + (r() - 0.5) * 8;
    out += `<rect x="${x.toFixed(1)}" y="${(22 + k * 12.5).toFixed(1)}" width="${w.toFixed(1)}" height="${(3 + r() * 2).toFixed(1)}" rx="2" fill="#ffd08a" opacity="${Math.max(0.05, 0.5 - k * 0.03).toFixed(2)}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="220" viewBox="0 0 640 220"><defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter></defs><g filter="url(#b)">${out}</g></svg>`;
}

/** Bitmap pixels per CSS px: sharp on Retina screens up to the tiles' own size. */
export const TILE_SCALE = 2;

/** Tanding's five, for the stage and the cards (BossArt.astro), and what they give (GearArt.astro) */
const bosses = Object.fromEntries(Object.entries(sprites).flatMap(([id, { up, down, shade }]) => [[`boss-${id}`, up.svg], [`boss-${id}-down`, down.svg], [`boss-${id}-shade`, shade.svg]]));
const gear = Object.fromEntries(Object.entries(gearSvgs).map(([id, svg]) => [`gear-${id}`, svg]));

/** the repeating scenery, the growing city's drawings (src/lib/city.ts), then Tanding */
const svgs: Record<string, string> = { clouds: clouds(), skyline: skyline(), buildings: buildings(), lamps: lamps(), rain: rain(), puddles: puddles(), ...cityArt.svgs, ...bosses, ...gear };

/** Each tile with its file name, which changes with the drawing so it can be cached for good. */
export const tiles = Object.entries(svgs).map(([name, svg]) => {
  /** soft gradients: lossy is far smaller and looks the same; flat colours stay lossless */
  const lossy = name === "clouds" || name === "puddles";
  /** blurred all over: twice the pixels would show nothing more */
  const scale = name === "clouds" ? 1 : TILE_SCALE;
  /** px to cut off on both sides */
  const bleed = name === "clouds" ? CLOUD_BLEED * scale : 0;
  return { name, svg, lossy, scale, bleed, file: `${name}-${createHash("sha256").update(`${scale} ${lossy} ${svg}`).digest("hex").slice(0, 8)}` };
});

export const tileUrl = (name: string) => {
  const t = tiles.find((x) => x.name === name);
  if (!t) throw new Error(`no scenery tile "${name}"`);
  return `/scene/${t.file}.webp`;
};

/** The tile as a CSS background. Its size in CSS px is set by the stylesheet. */
export const tile = (name: string) => `background-image:url(${tileUrl(name)})`;
