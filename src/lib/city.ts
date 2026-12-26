/**
 * Jakarta grows with the career (Scene.astro, ride.ts). Behind each stop stands
 * the city of that stop's year: in 2017 the elevated railway is going up, from
 * 2019 (it opened that March) its trains run, and by now the towers are done.
 * Each stop also has one building that lights up when a visitor stops there to
 * read ("Nyalakan Jakarta"), so it is drawn twice: at dusk, and its lights alone.
 *
 * Drawn as SVG here and saved as bitmaps with the other scenery by
 * src/pages/scene/[tile].webp.ts: Safari only moves bitmaps smoothly.
 *
 * Units: 10 to the metre. The band the city stands in, as tall as the mid
 * buildings (24% of the stage), is 420 units: 42 m of city.
 */
import type { Chapter } from "./ride";
import { BAND, DECK_TOP, LAUNCHER, SPAN, STATION_W, TRAIN } from "./cityGeo";

/** SVG px per unit (the bitmaps are drawn at TILE_SCALE times this): about 2x a laptop's band */
const PX = 0.55;
const PIER_TOP = BAND - 110;

function prng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const f = (n: number) => +n.toFixed(1);
const doc = (w: number, h: number, body: string, defs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w * PX)}" height="${f(h * PX)}" viewBox="0 0 ${f(w)} ${f(h)}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, extra = "") =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`;
const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, w: number, extra = "") =>
  `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${stroke}" stroke-width="${w}"${extra ? ` ${extra}` : ""}/>`;

/** dusk: nearer than the mid buildings, so a little darker; edges facing the low sun glow */
const C = {
  bodies: ["#311838", "#2c1533", "#36193b", "#2f1a3a"],
  // the railway's concrete, lighter than the blocks behind it: it catches the sunset
  rail: "#5a3955",
  railLow: "#44293f",
  railTop: "#6c4566",
  concrete: "#4d2e52",
  column: "#43284a",
  steel: "#3a2140",
  rim: "#e9876a",
  win: ["#ffc777", "#ffe3c2", "#ffd08a"],
  dark: "#22102a",
  red: "#ff5a4a",
  lamp: "#fff2d4",
  net: "#3a4a49",
};
const glowDefs = `<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>`;

/* ------------------------------------------------------------------ eras */

export type Era = "before" | "building" | "opened" | "grown";

/** The stop's first year, if its timeline label has one ("2017–21" → 2017). */
const startYear = (c: Chapter) => {
  const y = c.tl[0].match(/\b(?:19|20)\d{2}\b/)?.[0];
  return y ? Number(y) : undefined;
};

export function eraOf(c: Chapter, k: number): Era {
  if (k === 0 || c.kind === "intro") return "before";
  const y = startYear(c);
  if (y === undefined) return "grown"; // the projects, the workshop, contact: now
  if (y < 2019) return "building";
  if (y < 2023) return "opened";
  return "grown";
}

/* ---------------------------------------------------------------- towers */

interface TowerSpec {
  style: "glass" | "concrete" | "flats" | "skeleton" | "ruko";
  /** width and roof height, in units */
  w: number;
  h: number;
  crown?: "spire" | "led" | "step" | "flat";
  /** a tower crane on its roof (topping out) or on the lot beside it */
  crane?: "roof" | "ground";
  seed: number;
}

/** The buildings, one per stop; POOLS and NEWEST (below) say which stop gets which. */
const TOWERS: TowerSpec[] = [
  { style: "ruko", w: 300, h: 110, crane: "ground", seed: 1 }, // before: shophouses, an empty lot fenced off
  { style: "skeleton", w: 210, h: 280, crane: "roof", seed: 2 }, // 2017: a frame going up
  { style: "glass", w: 190, h: 330, crane: "roof", seed: 3 }, // topping out
  { style: "concrete", w: 170, h: 370, crown: "spire", seed: 4 },
  { style: "glass", w: 230, h: 350, crown: "led", seed: 5 },
  { style: "flats", w: 250, h: 300, crown: "flat", seed: 6 },
  { style: "glass", w: 170, h: 395, crown: "step", seed: 7 },
  { style: "concrete", w: 220, h: 330, crown: "led", seed: 8 },
  { style: "glass", w: 200, h: 410, crown: "spire", seed: 9 }, // now: the newest, the tallest
  { style: "concrete", w: 200, h: 360, crown: "step", seed: 10 },
  { style: "flats", w: 270, h: 240, crown: "flat", seed: 11 }, // after it: flats at the edge of town
];

interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  /** lit at dusk already; lit once the visitor stops */
  dusk: boolean;
  on: boolean;
  color: string;
  op: number;
}

/**
 * A tower crane. mx: mast x; base and top: y of its foot and its jib (SVG y, down).
 * Returns the steel (dusk) and its lights.
 */
function crane(mx: number, base: number, top: number, jib: number, load: boolean) {
  const cj = jib * 0.34;
  let s = "";
  // mast: a lattice of two legs and zigzag braces
  s += line(mx - 7, base, mx - 7, top, C.steel, 2.4) + line(mx + 7, base, mx + 7, top, C.steel, 2.4);
  for (let y = base, i = 0; y > top + 4; y -= 16, i++) s += line(i % 2 ? mx - 7 : mx + 7, y, i % 2 ? mx + 7 : mx - 7, y - 16, C.steel, 1.2);
  // jib to the left, counter-jib to the right, the apex and its ties
  s += line(mx - jib, top + 2, mx + cj, top + 2, C.steel, 2.2) + line(mx - jib, top + 12, mx, top + 12, C.steel, 2);
  for (let x = mx, i = 0; x > mx - jib + 8; x -= 14, i++) s += line(x, i % 2 ? top + 2 : top + 12, x - 14, i % 2 ? top + 12 : top + 2, C.steel, 1);
  s += `<path d="M${f(mx - 7)} ${f(top + 2)} L${f(mx)} ${f(top - 26)} L${f(mx + 7)} ${f(top + 2)}" fill="none" stroke="${C.steel}" stroke-width="2"/>`;
  s += line(mx, top - 26, mx - jib * 0.62, top + 2, C.steel, 0.9) + line(mx, top - 26, mx + cj, top + 2, C.steel, 0.9);
  s += rect(mx + cj - 30, top + 2, 30, 18, "#2a1730"); // counterweight
  s += rect(mx + 7, top + 4, 15, 12, C.steel); // the operator's cab
  // trolley, hook and what it is lifting
  const tx = mx - jib * 0.55;
  const hook = top + 12 + Math.min(150, (base - top) * 0.45);
  s += rect(tx - 5, top + 11, 10, 4, C.steel) + line(tx, top + 15, tx, hook, C.steel, 0.8) + rect(tx - 3, hook, 6, 5, C.steel);
  if (load) s += rect(tx - 16, hook + 5, 32, 9, "#5a3a5a") + line(tx - 13, hook + 5, tx, hook, C.steel, 0.7) + line(tx + 13, hook + 5, tx, hook, C.steel, 0.7);
  // aviation lights: on at dusk
  s += `<circle cx="${f(mx)}" cy="${f(top - 27)}" r="3.2" fill="${C.red}"/><circle cx="${f(mx - jib)}" cy="${f(top + 2)}" r="2.6" fill="${C.red}"/>`;
  // lit: the cab and a floodlight from the jib onto the site
  let lit = rect(mx + 9, top + 6, 8, 6, C.win[2]);
  const fx = mx - jib * 0.3;
  lit += `<polygon points="${f(fx - 4)},${f(top + 13)} ${f(fx + 4)},${f(top + 13)} ${f(fx + 60)},${f(base)} ${f(fx - 70)},${f(base)}" fill="url(#flood)"/>`;
  lit += `<circle cx="${f(fx)}" cy="${f(top + 14)}" r="3" fill="${C.lamp}"/><circle cx="${f(fx)}" cy="${f(top + 14)}" r="9" fill="${C.lamp}" opacity="0.35" filter="url(#glow)"/>`;
  return { steel: s, lit };
}

const floodDefs = `<linearGradient id="flood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.lamp}" stop-opacity="0.28"/><stop offset="1" stop-color="${C.lamp}" stop-opacity="0"/></linearGradient>`;

/**
 * A stop's building: its dusk drawing and, the same size, its lights alone.
 * cx: where the building's middle is in the drawing, 0..1 of its width.
 */
export function towerArt(t: TowerSpec) {
  const r = prng(t.seed * 97 + 13);
  const { w, h } = t;
  const crownH = t.crown === "spire" ? 74 : t.crown === "step" ? 34 : t.crown === "flat" ? 16 : 0;
  const jib = t.crane ? Math.max(170, w * 1.05) : 0;
  const mastX = t.crane === "roof" ? w * 0.7 : w + 90; // local x, from the building's left
  const mastTop = t.crane === "roof" ? h + 120 : Math.max(h + 140, 330); // above the ground
  const minX = Math.min(0, t.crane ? mastX - jib : 0) - 10;
  const maxX = Math.max(w, t.crane ? mastX + jib * 0.34 + 10 : w) + 10;
  const W = maxX - minX;
  const H = Math.max(h + crownH, t.crane ? mastTop + 32 : 0) + 8;
  const X = (x: number) => x - minX;
  const Y = (y: number) => H - y; // y: above the ground
  const L = X(0); // the building's left edge in the drawing

  let base = "";
  let lit = "";
  const cells: Cell[] = [];
  const cell = (x: number, y: number, cw: number, ch: number, duskP = 0.13, onP = 0.86) => {
    const roll = r();
    const roll2 = r();
    cells.push({ x, y, w: cw, h: ch, dusk: roll < duskP, on: roll < duskP || roll2 < onP, color: C.win[Math.floor(r() * C.win.length)], op: 0.62 + r() * 0.34 });
  };
  const body = C.bodies[t.seed % C.bodies.length];
  const floorH = 35;
  const floors = Math.floor(h / floorH);

  if (t.style === "glass") {
    // the curtain wall holds the violet of the sky above and goes dark toward the street
    base += `<defs><linearGradient id="g${t.seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3a6c"/><stop offset="0.55" stop-color="#3a1f45"/><stop offset="1" stop-color="${body}"/></linearGradient></defs>`;
    base += rect(L, Y(h), w, h, `url(#g${t.seed})`);
    base += `<polygon points="${f(L + w * 0.55)},${f(Y(h))} ${f(L + w)},${f(Y(h))} ${f(L + w)},${f(Y(h * 0.35))}" fill="#ff9f7a" opacity="0.1"/>`;
    const bay = 26;
    const bays = Math.floor(w / bay);
    const ox = L + (w - bays * bay) / 2;
    for (let b = 1; b < bays; b++) base += line(ox + b * bay, Y(h), ox + b * bay, Y(0), C.dark, 1.4, `opacity="0.55"`);
    for (let k = 1; k < floors; k++) base += line(L, Y(k * floorH), L + w, Y(k * floorH), C.dark, 1, `opacity="0.4"`);
    for (let k = 1; k < floors - (t.crown === "led" ? 1 : 0); k++) for (let b = 0; b < bays; b++) cell(ox + b * bay + 2.5, Y(k * floorH + floorH) + 3, bay - 5, floorH - 7);
  } else if (t.style === "concrete" || t.style === "flats") {
    base += rect(L, Y(h), w, h, body);
    const bay = t.style === "flats" ? 32 : 28;
    const bays = Math.floor((w - 12) / bay);
    const ox = L + (w - bays * bay) / 2;
    for (let k = 1; k < floors - (t.crown === "led" ? 1 : 0); k++) {
      const y0 = Y(k * floorH + floorH);
      if (t.style === "flats") {
        // a balcony slab and railing under each floor of flats
        base += rect(L - 3, Y(k * floorH) - 5, w + 6, 5, "#4b2b50") + line(L - 3, Y(k * floorH) - 12, L + w + 3, Y(k * floorH) - 12, "#4b2b50", 1);
      }
      for (let b = 0; b < bays; b++) {
        const cw = bay * (t.style === "flats" ? 0.6 : 0.5);
        const ch = floorH * (t.style === "flats" ? 0.48 : 0.5);
        const x = ox + b * bay + (bay - cw) / 2;
        const y = y0 + (floorH - ch) / 2 - (t.style === "flats" ? 3 : 0);
        base += rect(x, y, cw, ch, C.dark, `opacity="0.65"`);
        cell(x, y, cw, ch);
      }
    }
  } else if (t.style === "skeleton") {
    // the frame so far: slabs and columns, the top floor still in formwork, a safety net below
    const built = floors - 1;
    for (let k = 0; k <= built; k++) base += rect(L, Y(k * floorH) - 6, w, 6, C.concrete) + rect(L, Y(k * floorH) - 6, w, 1.6, C.rim, `opacity="0.45"`);
    const cols = Math.round(w / 42);
    for (let i = 0; i <= cols; i++) base += rect(L + (i * (w - 7)) / cols, Y(built * floorH), 7, built * floorH, C.column);
    base += rect(L + 6, Y(h), w - 12, h - built * floorH - 6, "#6a4a5e", `opacity="0.9"`);
    for (let x = 10; x < w - 10; x += 12) base += line(L + x, Y(h), L + x, Y(h + 16), "#7a5a6a", 1.1);
    const netTop = Math.round(built * 0.62) * floorH;
    base += rect(L, Y(netTop), w * 0.58, netTop - floorH, C.net, `opacity="0.6"`);
    for (let y = floorH; y < netTop; y += 7) base += line(L, Y(y), L + w * 0.58, Y(y), "#2b3837", 0.6, `opacity="0.5"`);
    // lit: work lamps on the floors being built
    for (let k = 1; k <= built; k++) {
      const n = k > built * 0.6 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const x = L + 14 + r() * (w - 28);
        const y = Y(k * floorH) + 8;
        lit += `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="${C.lamp}" opacity="0.32" filter="url(#glow)"/><circle cx="${f(x)}" cy="${f(y)}" r="2.6" fill="${C.lamp}"/>`;
      }
    }
  } else {
    // ruko: a row of two- and three-storey shophouses, roller shutters down for the evening
    const unit = w / 5;
    for (let i = 0; i < 5; i++) {
      const uh = [78, 100, 112, 86, 104][i];
      const x = L + i * unit;
      const fill = i % 2 ? "#3a1e3d" : "#432244";
      base += rect(x, Y(uh), unit - 2, uh, fill) + rect(x, Y(uh), unit - 2, 2, C.rim, `opacity="0.5"`);
      base += rect(x + 4, Y(32), unit - 10, 30, "#5a4a63");
      for (let y = 4; y < 30; y += 4) base += line(x + 4, Y(32) + y, x + unit - 6, Y(32) + y, "#463a52", 0.8);
      for (let fl = 1; fl * 35 + 30 < uh; fl++)
        for (const wx of [0.2, 0.58]) {
          const cx0 = x + unit * wx;
          const cy0 = Y(fl * 35 + 30);
          base += rect(cx0, cy0, unit * 0.22, 16, C.dark, `opacity="0.6"`);
          cell(cx0, cy0, unit * 0.22, 16, 0.2, 0.8);
        }
      if (i === 1 || i === 4) base += rect(x + unit * 0.55, Y(uh + 12), 14, 12, "#5a4a63"); // a water tank on the roof
      // lit: shops open again after maghrib
      if (i !== 2) lit += rect(x + 4, Y(32), unit - 10, 30, i % 2 ? C.win[2] : C.win[0], `opacity="0.78"`) + rect(x + 4, Y(32), unit - 10, 5, "#5a4a63");
    }
    // the empty lot beside them, fenced off with zinc sheets: the rail is coming
    const fx = L + w + 8;
    base += rect(fx, Y(26), 150, 26, "#6b6380");
    for (let x = 4; x < 150; x += 6) base += line(fx + x, Y(26), fx + x, Y(0), "#57506b", 1.2);
    base += rect(fx, Y(26), 150, 2, C.rim, `opacity="0.4"`);
  }

  // edges toward the low sun (right and top)
  if (t.style !== "skeleton" && t.style !== "ruko") base += rect(L + w - 3, Y(h), 3, h, C.rim, `opacity="0.42"`) + rect(L, Y(h), w, 3, C.rim, `opacity="0.55"`);

  // crowns
  if (t.crown === "spire") {
    base += rect(L + w / 2 - 1.6, Y(h + 70), 3.2, 70, C.steel) + `<circle cx="${f(L + w / 2)}" cy="${f(Y(h + 71))}" r="3.4" fill="${C.red}"/>`;
    lit += `<circle cx="${f(L + w / 2)}" cy="${f(Y(h + 71))}" r="10" fill="${C.red}" opacity="0.45" filter="url(#glow)"/>`;
    lit += rect(L + 6, Y(h) + 6, w - 12, 3, C.win[1], `opacity="0.85"`);
  } else if (t.crown === "led") {
    base += rect(L, Y(h), w, 16, "#3c1e44") + rect(L + 4, Y(h) + 6, w - 8, 3, "#6a4a6e");
    lit += rect(L + 4, Y(h) + 4, w - 8, 8, C.win[2], `opacity="0.55" filter="url(#glow)"`) + rect(L + 4, Y(h) + 6, w - 8, 3, "#ffe7b8");
  } else if (t.crown === "step") {
    base += rect(L + w * 0.15, Y(h + 20), w * 0.7, 20, body) + rect(L + w * 0.3, Y(h + 34), w * 0.4, 14, body);
    base += rect(L + w * 0.15, Y(h + 20), w * 0.7, 2, C.rim, `opacity="0.5"`) + rect(L + w * 0.3, Y(h + 34), w * 0.4, 2, C.rim, `opacity="0.5"`);
    lit += line(L + w * 0.15, Y(h + 20) + 1, L + w * 0.85, Y(h + 20) + 1, "#ffe3c2", 1.6) + line(L + w * 0.3, Y(h + 34) + 1, L + w * 0.7, Y(h + 34) + 1, "#ffe3c2", 1.6);
  } else if (t.crown === "flat") {
    base += rect(L + w * 0.12, Y(h + 14), 30, 14, "#3c2242") + rect(L + w * 0.6, Y(h + 10), 46, 10, "#3c2242");
    lit += `<circle cx="${f(L + w * 0.12 + 15)}" cy="${f(Y(h + 14) - 2)}" r="2.4" fill="${C.red}"/>`;
  }

  // windows: a few lit at dusk; nearly all of them once the visitor has stopped
  for (const c of cells) {
    if (c.dusk) base += rect(c.x, c.y, c.w, c.h, C.win[0], `opacity="${f(0.3 + c.op * 0.25)}"`);
    if (c.on) lit += rect(c.x, c.y, c.w, c.h, c.color, `opacity="${f(c.op)}"`);
  }

  if (t.crane) {
    const cr = crane(X(mastX), Y(t.crane === "roof" ? h : 0), Y(mastTop), jib, t.style === "skeleton");
    base += cr.steel;
    lit += cr.lit;
  }

  return {
    base: doc(W, H, base),
    lit: doc(W, H, lit, glowDefs + floodDefs),
    W,
    H,
    /** the building's middle, 0..1 of the drawing's width */
    cx: (L + w / 2) / W,
  };
}

/* ------------------------------------------------------------------ rail */

/** A span of the elevated railway, 300 × 420: the pier (raw: still rebar, no cap yet). */
function piers(raw: boolean) {
  const x = SPAN / 2;
  let s = rect(x - 11, PIER_TOP + (raw ? 18 : 0), 22, BAND - PIER_TOP, C.rail);
  s += rect(x + 7, PIER_TOP + (raw ? 18 : 0), 4, BAND - PIER_TOP, C.rim, `opacity="0.45"`) + rect(x - 11, PIER_TOP + (raw ? 18 : 0), 6, BAND - PIER_TOP, C.railLow);
  if (raw) {
    for (let i = -8; i <= 8; i += 4) s += line(x + i, PIER_TOP + 18, x + i, PIER_TOP + 2, "#6a4a5e", 1.2);
    s += rect(x - 14, PIER_TOP + 8, 28, 10, "#5a3a5a", `opacity="0.85"`); // formwork
  } else {
    s += `<path d="M${x - 40} ${PIER_TOP - 16} H${x + 40} L${x + 14} ${PIER_TOP + 2} H${x - 14} Z" fill="${C.rail}"/>`;
    s += rect(x - 40, PIER_TOP - 16, 80, 2, C.rim, `opacity="0.6"`);
  }
  return doc(SPAN, BAND, s);
}

/** The finished deck over one span: box girder, parapet lit by the sunset, catenary. */
function deck() {
  let s = rect(0, DECK_TOP + 10, SPAN, 22, C.rail) + rect(0, DECK_TOP + 26, SPAN, 6, C.railLow);
  s += rect(0, DECK_TOP, SPAN, 10, C.railTop) + rect(0, DECK_TOP, SPAN, 2, C.rim, `opacity="0.8"`);
  // catenary: a mast over each pier, its arm, and the wire the trains draw power from
  s += rect(SPAN / 2 - 1.3, DECK_TOP - 52, 2.6, 52, C.railLow) + line(SPAN / 2, DECK_TOP - 48, SPAN / 2 - 30, DECK_TOP - 48, C.railLow, 1.6);
  s += line(0, DECK_TOP - 46, SPAN, DECK_TOP - 46, C.railLow, 1, `opacity="0.85"`);
  return doc(SPAN, BAND, s);
}

/**
 * The launching gantry at the end of the finished deck, span by span: it stands on
 * the deck at one pier and on the next pier cap, with a span's segments hung from
 * it, and its nose reaching on toward the bare piers. 480 wide, its legs 300 apart
 * (one span) at x = 150 and 450, so ride.ts can stand them on the piers.
 */
function launcher() {
  const W = LAUNCHER.w;
  const [l0, l1] = LAUNCHER.legs;
  const top = DECK_TOP - 74;
  const bot = DECK_TOP - 36;
  const steel = "#6a4352";
  let s = line(4, top, W - 4, top, steel, 3.5) + line(4, bot, W - 4, bot, steel, 3.5);
  for (let x = 4, i = 0; x < W - 20; x += 24, i++) s += line(x, i % 2 ? top : bot, x + 24, i % 2 ? bot : top, steel, 1.5);
  s += line(4, top, W - 4, top, C.rim, 1, `opacity="0.5"`);
  // its legs: one on the pier cap ahead, one on the finished deck
  s += rect(l0 - 5, bot, 10, PIER_TOP - 16 - bot, "#563445") + rect(l1 - 5, bot, 10, DECK_TOP - bot, "#563445");
  // the next span's segments, hung from it, waiting to be tied together
  for (let i = 0; i < 5; i++) {
    const x = l0 + 16 + i * 55;
    s += line(x + 10, bot, x + 10, DECK_TOP + 6, steel, 0.9) + line(x + 38, bot, x + 38, DECK_TOP + 6, steel, 0.9);
    s += rect(x, DECK_TOP + 6, 49, 26, C.concrete) + rect(x, DECK_TOP + 6, 49, 2, C.rim, `opacity="0.4"`);
  }
  s += `<circle cx="10" cy="${top - 4}" r="3" fill="#ffb45e"/><circle cx="${W - 10}" cy="${top - 4}" r="3" fill="#ffb45e"/>`;
  return { svg: doc(W, BAND, s), w: W };
}

/** The first station of the line, where its trains turn back: three spans long (90 m), longer than a train. */
function station() {
  const W = STATION_W;
  const roof = DECK_TOP - 70;
  let s = `<path d="M0 ${roof + 14} Q${W / 2} ${roof - 14} ${W} ${roof + 14} V${roof + 20} H0 Z" fill="${C.railTop}"/>`;
  s += `<path d="M0 ${roof + 14} Q${W / 2} ${roof - 14} ${W} ${roof + 14}" fill="none" stroke="${C.rim}" stroke-opacity="0.55" stroke-width="2"/>`;
  for (let i = 0; i <= 8; i++) s += rect(8 + (i * (W - 22)) / 8, roof + 18, 6, DECK_TOP - roof - 18, C.rail);
  s += rect(14, DECK_TOP - 16, W - 28, 6, C.win[2], `opacity="0.55"`); // the platform lights
  s += rect(0, DECK_TOP, W, 34, C.rail) + rect(0, DECK_TOP + 28, W, 6, C.railLow) + rect(0, DECK_TOP, W, 2, C.rim, `opacity="0.8"`);
  // stairs and the entrance hall, between two piers (they stand at 150, 450 and 750)
  s += rect(560, DECK_TOP + 34, 80, BAND - DECK_TOP - 34, "#2f1836") + rect(560, DECK_TOP + 34, 80, 2, C.rim, `opacity="0.3"`);
  s += rect(574, BAND - 30, 52, 30, C.win[2], `opacity="0.5"`);
  return { svg: doc(W, BAND, s), w: W };
}

/**
 * A four-car train, the same at both ends: it runs both ways. Only what shows above
 * the parapet: it is drawn in front of the deck, standing on the parapet's top.
 */
function train() {
  const car = 200;
  const gap = 4;
  const cars = 4;
  const W = TRAIN.w; // cars * car + (cars - 1) * gap
  const top = 8;
  const H = TRAIN.h;
  let s = "";
  for (let i = 0; i < cars; i++) {
    const x = i * (car + gap);
    const nose = i === 0 ? "start" : i === cars - 1 ? "end" : "";
    const r0 = nose === "start" ? 12 : 2;
    const r1 = nose === "end" ? 12 : 2;
    s += `<path d="M${x + r0} ${top} H${x + car - r1} Q${x + car} ${top} ${x + car} ${top + r1} V${H} H${x} V${top + r0} Q${x} ${top} ${x + r0} ${top} Z" fill="#cdbfc4"/>`;
    s += rect(x, top, car, 3, "#a698a8") + rect(x, H - 3, car, 3, "#7d6f82");
    s += rect(x, top + 22, car, 4, "#4fb3a0"); // the line's colour
    for (let wx = x + (nose === "start" ? 24 : 10); wx < x + car - (nose === "end" ? 24 : 10); wx += 23) s += rect(wx, top + 7, 16, 11, C.win[2], `opacity="0.85"`);
    if (i === 1 || i === cars - 2) s += `<path d="M${x + 60} ${top} L${x + 72} 1 L${x + 84} ${top}" fill="none" stroke="#3a2140" stroke-width="1.2"/>`;
  }
  s += rect(3, top + 15, 7, 5, C.lamp) + rect(W - 10, top + 15, 7, 5, C.lamp);
  return { svg: doc(W, H, s), w: W, h: H };
}

/* -------------------------------------------------------------- the lot */

const L1 = launcher();
const ST = station();
const TR = train();

/** Every drawing above, by tile name, for the scenery route; with what CSS needs to size it. */
export const cityArt = (() => {
  const svgs: Record<string, string> = {
    "rail-piers": piers(false),
    "rail-raw": piers(true),
    "rail-deck": deck(),
    "rail-launcher": L1.svg,
    "rail-station": ST.svg,
    "rail-train": TR.svg,
  };
  const towers = TOWERS.map((t, i) => {
    const a = towerArt(t);
    svgs[`tower-${i}`] = a.base;
    svgs[`tower-${i}-lit`] = a.lit;
    return { W: a.W, H: a.H, cx: a.cx };
  });
  return { svgs, towers, launcher: L1.w, station: ST.w, train: { w: TR.w, h: TR.h }, deckTop: DECK_TOP, pierTop: PIER_TOP };
})();

/* --------------------------------------------------- the row, stop by stop */

/** The city row's parallax: just in front of the mid buildings (0.4). */
export const ERA_F = 0.5;

/** Buildings for each era, in the order the stops of that era meet them. */
const POOLS: Record<Era, number[]> = { before: [0], building: [1], opened: [2, 3], grown: [4, 5, 6, 7, 9] };
/** contact (now) always gets the newest, tallest one, and Kejar senja after it the flats */
const NEWEST = 8;
const FLATS = 10;

export interface EraPiece {
  k: number;
  era: Era;
  tower?: { i: number; W: number; H: number; cx: number; h: number };
  /** has the railway (all but "before") */
  rail: boolean;
  /** building: where the finished deck ends, 0..1 of the piece; ride.ts stands it on a pier */
  deckEnd?: number;
  /** where the first station stands, 0..1 of the piece */
  station?: number;
}

/**
 * One piece of the city per stop, each as wide as the row moves between two
 * stops, so the rail runs on unbroken from piece to piece; and two more after
 * the last stop, where the line carries on out of sight.
 */
export function eraPieces(chapters: Chapter[]): EraPiece[] {
  const n = chapters.length;
  const eras = chapters.map((c, k) => eraOf(c, k));
  const firstOpen = eras.findIndex((e) => e === "opened" || e === "grown");
  const used: Record<Era, number> = { before: 0, building: 0, opened: 0, grown: 0 };
  const out: EraPiece[] = [];
  for (let k = 0; k < n + 2; k++) {
    const era: Era = k < n ? eras[k] : "grown";
    const p: EraPiece = { k, era, rail: era !== "before" };
    if (k < n) {
      const pool = POOLS[era];
      const { kind } = chapters[k];
      const i = kind === "park" ? NEWEST : kind === "senja" ? FLATS : pool[used[era]++ % pool.length];
      p.tower = { i, ...cityArt.towers[i], h: TOWERS[i].h };
    }
    if (era === "building") p.deckEnd = 0.72;
    // past the middle of its piece: from the stop before, only the finished line shows
    if (k === firstOpen) p.station = 0.5;
    out.push(p);
  }
  return out;
}
