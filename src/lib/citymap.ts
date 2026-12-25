import { createHash } from "node:crypto";

/**
 * The client-work city map: a small isometric diorama of Jakarta at dusk, Monas
 * in the middle and one block for each client project, each with a building
 * that says what the project was (a showroom, a crane, a clock tower…).
 *
 * It is pixel art: drawn here as SVG at 1 unit = 1 pixel with crisp edges,
 * saved as a PNG by src/pages/map/[map].png.ts and shown scaled up with
 * image-rendering: pixelated. The pins and labels over it are HTML, at the
 * percentages pins() gives, so the text stays sharp and accessible.
 */

export const MAP_W = 352;
export const MAP_H = 282;

const A = 16; // half a tile's width
const B = 8; // half its height (2:1, the pixel-art isometric)
const OX = MAP_W / 2;
const OY = 88;
const N = 11; // 3 blocks of 3 tiles, with roads between: 0-2 | 3 | 4-6 | 7 | 8-10
const SLAB = 9;

type Pt = [number, number];
const P = (gx: number, gy: number, z = 0): Pt => [OX + (gx - gy) * A, OY + (gx + gy) * B - z];
const r = Math.round;
const poly = (pts: Pt[], fill: string, extra = "") => `<polygon points="${pts.map(([x, y]) => `${r(x)},${r(y)}`).join(" ")}" fill="${fill}"${extra}/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${r(x)}" y="${r(y)}" width="${w}" height="${h}" fill="${fill}"/>`;

function prng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

interface Shade {
  top: string;
  left: string;
  right: string;
}

/** a box on the ground: footprint w × d tiles from (gx, gy), h pixels tall, from z up */
function box(gx: number, gy: number, w: number, d: number, h: number, c: Shade, z = 0) {
  const n = P(gx, gy, z + h);
  const e = P(gx + w, gy, z + h);
  const s = P(gx + w, gy + d, z + h);
  const wt = P(gx, gy + d, z + h);
  const sb = P(gx + w, gy + d, z);
  const wb = P(gx, gy + d, z);
  const eb = P(gx + w, gy, z);
  return poly([wt, s, sb, wb], c.left) + poly([s, e, eb, sb], c.right) + poly([n, e, s, wt], c.top);
}

/** a patch on a box's left face (the one along gy + d): t along the face 0..1, z in pixels */
function onLeft(gx: number, gy: number, w: number, d: number, t0: number, t1: number, z0: number, z1: number, fill: string) {
  const at = (t: number, z: number) => P(gx + w * t, gy + d, z);
  return poly([at(t0, z1), at(t1, z1), at(t1, z0), at(t0, z0)], fill);
}
/** the same on the right face (along gx + w), t running from the front corner back */
function onRight(gx: number, gy: number, w: number, d: number, t0: number, t1: number, z0: number, z1: number, fill: string) {
  const at = (t: number, z: number) => P(gx + w, gy + d * (1 - t), z);
  return poly([at(t0, z1), at(t1, z1), at(t1, z0), at(t0, z0)], fill);
}

/** rows of windows on both visible faces, some lit */
function windows(rnd: () => number, gx: number, gy: number, w: number, d: number, from: number, to: number, floor: number, lit = 0.45, dark = "#2a1a35") {
  let out = "";
  for (const [face, len] of [[onLeft, w], [onRight, d]] as const) {
    const cols = Math.max(1, Math.floor((len * A) / 6));
    for (let z = from; z + 4 <= to; z += floor) {
      for (let c = 0; c < cols; c++) {
        const t0 = (c + 0.3) / cols;
        const t1 = (c + 0.7) / cols;
        const roll = rnd();
        out += face(gx, gy, w, d, t0, t1, z, z + 4, roll < lit ? (roll < 0.08 ? "#ffe9c7" : "#ffc777") : dark);
      }
    }
  }
  return out;
}

/** a pixel disc */
function disc(cx: number, cy: number, rad: number, fill: string) {
  let out = "";
  for (let y = -rad; y <= rad; y++) {
    const half = Math.round(Math.sqrt(rad * rad - y * y));
    out += rect(cx - half, cy + y, half * 2 + 1, 1, fill);
  }
  return out;
}

/** a pixel crescent moon, opening to the right */
function crescent(cx: number, cy: number, fill: string) {
  let out = "";
  for (let y = -4; y <= 4; y++) {
    for (let x = -4; x <= 4; x++) {
      if (x * x + y * y <= 16 && (x - 2) * (x - 2) + (y + 1) * (y + 1) > 9) out += rect(cx + x, cy + y, 1, 1, fill);
    }
  }
  return out;
}

function tree(gx: number, gy: number, big = false) {
  const [x, y] = P(gx, gy);
  const s = big ? 5 : 4;
  return rect(x, y - 4, 1, 4, "#3a2140") + disc(x, y - 6 - s, s, "#2f5a48") + disc(x - 1, y - 7 - s, s - 1, "#3f7a5e") + rect(x - 2, y - 9 - s, 2, 2, "#6fa47c");
}

function lamp(gx: number, gy: number) {
  const [x, y] = P(gx, gy);
  return rect(x, y - 9, 1, 9, "#3a2140") + rect(x - 1, y - 11, 3, 2, "#ffd27a") + `<rect x="${r(x) - 3}" y="${r(y) - 2}" width="7" height="3" fill="#ffd27a" opacity=".22"/>`;
}

function car(gx: number, gy: number, color: string, alongX: boolean) {
  const [w, d] = alongX ? [0.5, 0.28] : [0.28, 0.5];
  const shade = { top: color, left: color, right: "#2a1730" };
  return box(gx, gy, w, d, 3, shade) + box(gx + w * 0.2, gy + d * 0.2, w * 0.6, d * 0.6, 2, { top: "#cfe3ee", left: "#8fb4c8", right: "#5f7f94" }, 3);
}

interface Piece {
  depth: number;
  svg: string;
}
interface Lot {
  id: string;
  /** the block, 0..2 each way */
  bx: number;
  by: number;
}
type Builder = (gx: number, gy: number, rnd: () => number) => { svg: string; top: Pt };

/* one building for each client project. Colours stay in the dusk palette. */
const builders: Record<string, Builder> = {
  // an event organiser: a seven-storey tower with two searchlights
  "level-7": (gx, gy, rnd) => {
    const [x, y] = [gx + 0.6, gy + 0.6];
    let svg = box(x, y, 1.8, 1.8, 70, { top: "#7a5a96", left: "#4e3168", right: "#38224c" });
    svg += windows(rnd, x, y, 1.8, 1.8, 6, 66, 9, 0.5);
    svg += box(x + 0.5, y + 0.5, 0.8, 0.8, 5, { top: "#9a7ab4", left: "#5e3e78", right: "#44285a" }, 70);
    const [tx, ty] = P(x + 0.9, y + 0.9, 75);
    svg += poly([[tx - 2, ty], [tx - 22, ty - 30], [tx - 15, ty - 33]], "#ffd27a", ' opacity=".4"');
    svg += poly([[tx + 2, ty], [tx + 22, ty - 30], [tx + 15, ty - 33]], "#ffd27a", ' opacity=".4"');
    svg += tree(gx + 2.7, gy + 0.4) + tree(gx + 0.3, gy + 2.7);
    return { svg, top: [tx, ty - 6] };
  },
  // a design-build firm: a building going up, and a tower crane
  "inflexion-builds": (gx, gy) => {
    const concrete = { top: "#b3a7b4", left: "#8a7f8f", right: "#685e70" };
    let svg = box(gx + 0.4, gy + 0.8, 1.8, 1.8, 14, concrete);
    for (const [cx, cy] of [[0.4, 0.8], [2.05, 0.8], [0.4, 2.45], [2.05, 2.45]]) svg += box(gx + cx, gy + cy, 0.15, 0.15, 12, concrete, 14);
    svg += box(gx + 0.4, gy + 0.8, 1.8, 1.8, 2, concrete, 26);
    svg += onLeft(gx + 0.4, gy + 0.8, 1.8, 1.8, 0, 1, 15, 16, "#ff9b3a");
    const yellow = { top: "#ffd75e", left: "#ffc233", right: "#d99a1a" };
    const [mx, my] = [gx + 2.5, gy + 0.3];
    svg += box(mx, my, 0.22, 0.22, 78, yellow);
    for (let z = 6; z < 76; z += 6) svg += onLeft(mx, my, 0.22, 0.22, 0, 1, z, z + 1, "#a8720e");
    const [jx, jy] = P(mx + 0.11, my + 0.11, 78);
    svg += rect(jx - 44, jy - 2, 58, 2, "#ffc233") + rect(jx + 8, jy - 2, 6, 5, "#685e70") + rect(jx - 3, jy - 6, 6, 4, "#d99a1a");
    svg += rect(jx - 40, jy, 1, 22, "#3a2140") + rect(jx - 42, jy + 22, 5, 3, "#ff9b3a");
    return { svg, top: [jx - 4, jy - 8] };
  },
  // an architecture studio: a calm cream cube with wood slats and a lit glass front
  "owiu-design": (gx, gy, rnd) => {
    const [x, y] = [gx + 0.5, gy + 0.5];
    let svg = box(x, y, 2, 1.9, 30, { top: "#f3e6d6", left: "#e2cdb6", right: "#c4a991" });
    for (let t = 0.04; t < 1; t += 0.09) svg += onLeft(x, y, 2, 1.9, t, t + 0.035, 4, 28, "#a8744a");
    svg += onRight(x, y, 2, 1.9, 0.1, 0.9, 4, 22, "#ffd08a") + onRight(x, y, 2, 1.9, 0.48, 0.52, 4, 22, "#c4a991");
    svg += box(x + 1.2, y + 0.3, 0.6, 0.6, 3, { top: "#5f9c74", left: "#3f7a5e", right: "#2f5a48" }, 30);
    void rnd;
    svg += tree(gx + 2.8, gy + 2.8, true);
    const [tx, ty] = P(x + 1, y + 0.95, 34);
    return { svg, top: [tx, ty - 4] };
  },
  // a handmade ceramics shop: striped awning, pots out front
  "owiu-goods": (gx, gy) => {
    const [x, y] = [gx + 0.7, gy + 0.6];
    let svg = box(x, y, 1.7, 1.3, 18, { top: "#e2c3a8", left: "#c98a6a", right: "#a86a50" });
    svg += onLeft(x, y, 1.7, 1.3, 0.15, 0.85, 3, 11, "#ffcf8a");
    for (let i = 0; i < 8; i++) svg += onLeft(x, y, 1.7, 1.3, i / 8, (i + 1) / 8, 12, 16, i % 2 ? "#fff4e6" : "#b0432c");
    const pots = ["#b0603e", "#e6d2b8", "#8f4a34", "#d9a07a"];
    for (let i = 0; i < 4; i++) {
      const [px, py] = P(x + 0.25 + i * 0.4, y + 1.6);
      svg += rect(px - 2, py - 4, 4, 4, pots[i]) + rect(px - 1, py - 5, 2, 1, pots[i]);
    }
    const [tx, ty] = P(x + 0.85, y + 0.65, 18);
    return { svg, top: [tx, ty - 4] };
  },
  // a car brand: a glass showroom with a red fascia, a car on the forecourt
  "mitsubishi-motors-indonesia": (gx, gy) => {
    const [x, y] = [gx + 0.3, gy + 0.3];
    const [w, d] = [2.4, 1.8];
    let svg = box(x, y, w, d, 22, { top: "#d8d0d8", left: "#7fb6c9", right: "#5f8fa8" });
    for (let t = 0.1; t < 1; t += 0.12) svg += onLeft(x, y, w, d, t, t + 0.015, 0, 18, "#e8f4f8") + onRight(x, y, w, d, t, t + 0.02, 0, 18, "#cfe3ee");
    svg += onLeft(x, y, w, d, 0, 1, 18, 22, "#d4302a") + onRight(x, y, w, d, 0, 1, 18, 22, "#a82420");
    svg += car(gx + 1.2, gy + 2.4, "#e8e4ec", true);
    const [tx, ty] = P(x + w / 2, y + d / 2, 22);
    return { svg, top: [tx, ty - 4] };
  },
  // a feminine-care brand: a soft pink house with a garden
  "hers-protex": (gx, gy, rnd) => {
    const [x, y] = [gx + 0.6, gy + 0.6];
    let svg = box(x, y, 1.8, 1.8, 16, { top: "#f2a9c6", left: "#e78fb2", right: "#c46a90" });
    svg += windows(rnd, x, y, 1.8, 1.8, 5, 14, 10, 0.7, "#8f4466");
    const apex = P(x + 0.9, y + 0.9, 30);
    svg += poly([P(x, y + 1.8, 16), P(x + 1.8, y + 1.8, 16), apex], "#b0577a") + poly([P(x + 1.8, y + 1.8, 16), P(x + 1.8, y, 16), apex], "#8f4466");
    for (let i = 0; i < 7; i++) {
      const [fx, fy] = P(gx + 0.2 + rnd() * 2.6, gy + 2.6 + rnd() * 0.3);
      svg += rect(fx, fy - 2, 2, 2, i % 2 ? "#ffa8c8" : "#fff4e6");
    }
    return { svg, top: [apex[0], apex[1] - 4] };
  },
  // a skincare academy: a teal school with a flask on the roof
  "wardah-skin-science-academy": (gx, gy, rnd) => {
    const [x, y] = [gx + 0.4, gy + 0.6];
    const [w, d] = [2.3, 1.8];
    let svg = box(x, y, w, d, 30, { top: "#bfe6e0", left: "#4fa3a0", right: "#367a7b" });
    svg += windows(rnd, x, y, w, d, 5, 24, 9, 0.5, "#24585a");
    svg += onLeft(x, y, w, d, 0, 1, 26, 30, "#e9fbf7") + onRight(x, y, w, d, 0, 1, 26, 30, "#c8ece6");
    const [fx, fy] = P(x + w / 2, y + d / 2, 30);
    svg += rect(fx - 2, fy - 18, 5, 8, "#e9fbf7") + disc(fx, fy - 6, 6, "#e9fbf7") + disc(fx, fy - 4, 4, "#6fd3c4") + rect(fx + 3, fy - 22, 2, 2, "#e9fbf7") + rect(fx - 1, fy - 25, 2, 2, "#e9fbf7");
    return { svg, top: [fx, fy - 27] };
  },
  // a Ramadan countdown: a clock tower with a crescent, and festival lights
  "detik-detik-berkahf": (gx, gy) => {
    const [x, y] = [gx + 1, gy + 1];
    let svg = box(gx + 0.3, gy + 1.9, 2.2, 0.8, 10, { top: "#e6c9a4", left: "#c9a47a", right: "#a07e58" });
    svg += box(x, y, 0.9, 0.9, 54, { top: "#e6c9a4", left: "#d9b48a", right: "#97704f" });
    const [cx, cy] = P(x + 0.45, y + 0.9, 42);
    svg += disc(cx, cy, 5, "#fff4e6") + rect(cx, cy - 4, 1, 4, "#3a2140") + rect(cx, cy, 3, 1, "#3a2140");
    const apex = P(x + 0.45, y + 0.45, 66);
    svg += poly([P(x, y + 0.9, 54), P(x + 0.9, y + 0.9, 54), apex], "#5e8a6e") + poly([P(x + 0.9, y + 0.9, 54), P(x + 0.9, y, 54), apex], "#3f6b52");
    const [mx, my] = apex;
    svg += crescent(mx, my - 7, "#ffc233");
    const bulbs = ["#ffc233", "#ff7452", "#86dcc4", "#ffa8c8"];
    for (let i = 0; i < 9; i++) {
      const [bx, by] = P(x + 0.9 + i * 0.22, y + 0.9 - i * 0.1, 34 - i * 2.6 + (i % 2));
      svg += rect(bx, by, 1, 1, bulbs[i % 4]);
    }
    return { svg, top: [mx, my - 12] };
  },
};

/** any other client project: a plain lit office block */
const generic: Builder = (gx, gy, rnd) => {
  const [x, y] = [gx + 0.6, gy + 0.6];
  const svg = box(x, y, 1.8, 1.8, 36, { top: "#8a6a8f", left: "#5e3e68", right: "#44285a" }) + windows(rnd, x, y, 1.8, 1.8, 5, 34, 8);
  const [tx, ty] = P(x + 0.9, y + 0.9, 36);
  return { svg, top: [tx, ty - 4] };
};

/** the eight blocks around Monas, clockwise from the back */
const RING: [number, number][] = [
  [2, 2],
  [1, 0],
  [2, 0],
  [2, 1],
  [0, 0],
  [1, 2],
  [0, 2],
  [0, 1],
];
/** where each known project would like to stand; others take what is left */
const PREFERRED: Record<string, [number, number]> = {
  "level-7": [0, 0],
  "inflexion-builds": [1, 0],
  "owiu-design": [2, 0],
  "owiu-goods": [2, 1],
  "mitsubishi-motors-indonesia": [2, 2],
  "hers-protex": [1, 2],
  "wardah-skin-science-academy": [0, 2],
  "detik-detik-berkahf": [0, 1],
};

function lots(ids: string[]): Lot[] {
  const taken = new Set<string>();
  const out: Lot[] = [];
  for (const id of ids.slice(0, 8)) {
    const want = PREFERRED[id];
    if (want && !taken.has(want.join())) {
      taken.add(want.join());
      out.push({ id, bx: want[0], by: want[1] });
    }
  }
  for (const id of ids.slice(0, 8)) {
    if (out.some((l) => l.id === id)) continue;
    const free = RING.find((b) => !taken.has(b.join()));
    if (!free) break;
    taken.add(free.join());
    out.push({ id, bx: free[0], by: free[1] });
  }
  return out;
}

function monas(): Piece {
  const [x, y] = [5.5, 5.5];
  const white = { top: "#fbf3f6", left: "#e2d6e2", right: "#b4a3bb" };
  let svg = tree(4.3, 4.3) + tree(6.7, 4.3) + tree(4.3, 6.7);
  svg += box(x - 0.9, y - 0.9, 1.8, 1.8, 5, { top: "#d9c3c8", left: "#b49aa6", right: "#8a7084" });
  svg += box(x - 0.45, y - 0.45, 0.9, 0.9, 5, white, 5);
  svg += box(x - 0.15, y - 0.15, 0.3, 0.3, 50, white, 10);
  const [fx, fy] = P(x, y, 60);
  svg += rect(fx - 2, fy - 2, 5, 3, "#ffc233") + rect(fx - 1, fy - 6, 3, 4, "#ffc233") + rect(fx, fy - 8, 1, 2, "#ffe3a0");
  svg += tree(6.7, 6.7);
  return { depth: 2 * 5.5 + 1, svg };
}

function ground(): string {
  let out = "";
  // the slab's earth sides, then its top
  out += poly([P(0, N), P(N, N), P(N, N, -SLAB), P(0, N, -SLAB)], "#4a2a4c");
  out += poly([P(N, N), P(N, 0), P(N, 0, -SLAB), P(N, N, -SLAB)], "#33193a");
  out += poly([P(0, N), P(N, N), P(N, N, -2), P(0, N, -2)], "#6a8a64");
  out += poly([P(N, N), P(N, 0), P(N, 0, -2), P(N, N, -2)], "#4f6e50");
  out += poly([P(0, 0), P(N, 0), P(N, N), P(0, N)], "#4d6e5e");
  // Monas' square
  out += poly([P(4, 4), P(7, 4), P(7, 7), P(4, 7)], "#b98a7a");
  out += poly([P(4.3, 4.3), P(6.7, 4.3), P(6.7, 6.7), P(4.3, 6.7)], "#c99d8a");
  // roads, with a pavement edge and a dashed centre line
  for (const k of [3, 7]) {
    out += poly([P(k - 0.08, 0), P(k + 1.08, 0), P(k + 1.08, N), P(k - 0.08, N)], "#8a6a7a");
    out += poly([P(0, k - 0.08), P(N, k - 0.08), P(N, k + 1.08), P(0, k + 1.08)], "#8a6a7a");
  }
  for (const k of [3, 7]) {
    out += poly([P(k, 0), P(k + 1, 0), P(k + 1, N), P(k, N)], "#2e2236");
    out += poly([P(0, k), P(N, k), P(N, k + 1), P(0, k + 1)], "#2e2236");
  }
  for (const k of [3.5, 7.5]) {
    for (let t = 0; t < N; t++) {
      if (t === 3 || t === 7) continue;
      for (const s of [0.15, 0.6]) {
        const [x0, y0] = P(k, t + s);
        const [x1, y1] = P(k, t + s + 0.25);
        out += poly([[x0, y0], [x1, y1], [x1, y1 + 1], [x0, y0 + 1]], "#e8c9a8");
        const [u0, v0] = P(t + s, k);
        const [u1, v1] = P(t + s + 0.25, k);
        out += poly([[u0, v0], [u1, v1], [u1, v1 + 1], [u0, v0 + 1]], "#e8c9a8");
      }
    }
  }
  return out;
}

export interface CityPin {
  id: string;
  /** percent of the map, the top of the building */
  x: number;
  y: number;
}

/**
 * One project's block on its own, for its social card: the building on a slab
 * of the map, with the pavement and two street lamps round it. The drawing has
 * room above it for the tallest building; the card trims what is left empty.
 */
export function cityBlock(id: string): string {
  const rnd = prng(23);
  const [a, b] = [-0.35, 3.35]; // the block, with its pavement
  let out = "";
  out += poly([P(a, b), P(b, b), P(b, b, -SLAB), P(a, b, -SLAB)], "#4a2a4c");
  out += poly([P(b, b), P(b, a), P(b, a, -SLAB), P(b, b, -SLAB)], "#33193a");
  out += poly([P(a, b), P(b, b), P(b, b, -2), P(a, b, -2)], "#9a7a88");
  out += poly([P(b, b), P(b, a), P(b, a, -2), P(b, b, -2)], "#7a5a6c");
  out += poly([P(a, a), P(b, a), P(b, b), P(a, b)], "#8a6a7a");
  out += poly([P(0, 0), P(3, 0), P(3, 3), P(0, 3)], "#4d6e5e");
  out += lamp(a + 0.15, a + 0.15);
  out += (builders[id] ?? generic)(0, 0, rnd).svg;
  out += lamp(a + 0.15, b - 0.15) + lamp(b - 0.15, a + 0.15);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${MAP_W}" height="${MAP_H + 60}" viewBox="0 -60 ${MAP_W} ${MAP_H + 60}" shape-rendering="crispEdges">${out}</svg>`;
}

/** the map's PNG file name (hashed, so a new map is never cached as the old one) and its pins */
export function cityFile(ids: string[]) {
  const map = cityMap(ids);
  const hash = createHash("sha1").update(map.svg).digest("hex").slice(0, 8);
  return { ...map, file: `client-work-${hash}.png` };
}

/** the map for these client projects, in order; the first eight get a block */
export function cityMap(ids: string[]): { svg: string; pins: CityPin[] } {
  const rnd = prng(23);
  const pieces: Piece[] = [monas()];
  const pins: CityPin[] = [];
  for (const lot of lots(ids)) {
    const gx = lot.bx * 4;
    const gy = lot.by * 4;
    const { svg, top } = (builders[lot.id] ?? generic)(gx, gy, rnd);
    pieces.push({ depth: gx + gy + 3, svg });
    pins.push({ id: lot.id, x: +((top[0] / MAP_W) * 100).toFixed(2), y: +((top[1] / MAP_H) * 100).toFixed(2) });
  }
  // street life: lamps on the pavements, a few cars
  const cars = ["#ffc233", "#86dcc4", "#ff7452", "#c3b4ff", "#fff4e6"];
  for (let t = 0.5; t < N; t += 2.5) {
    pieces.push({ depth: t + 3, svg: lamp(t, 2.85) + lamp(2.85, t) });
    pieces.push({ depth: t + 8.4, svg: lamp(t, 8.2) + lamp(8.2, t) });
  }
  for (let i = 0; i < 6; i++) {
    const alongX = i % 2 === 0;
    const road = i % 3 === 0 ? 7 : 3;
    const t = 0.6 + ((i * 3.7) % 9.4);
    const [gx, gy] = alongX ? [t, road + (i % 4 < 2 ? 0.15 : 0.55)] : [road + (i % 4 < 2 ? 0.55 : 0.15), t];
    pieces.push({ depth: gx + gy + 0.5, svg: car(gx, gy, cars[i % cars.length], alongX) });
  }
  pieces.sort((a, b) => a.depth - b.depth);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${MAP_W}" height="${MAP_H}" viewBox="0 0 ${MAP_W} ${MAP_H}" shape-rendering="crispEdges">${ground()}${pieces.map((p) => p.svg).join("")}</svg>`;
  return { svg, pins };
}
