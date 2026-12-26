/**
 * Tanding's pixel art, drawn rect by rect on its 320 × 180 canvas (fight.ts): the stage
 * at dusk with a painted cloth for each level, Emir in his real outfit (navy polo cap,
 * grey-blue jacket, raw selvedge jeans with the cuffs rolled, black shoes with a white N)
 * and what he has won, the five he fights, and what they throw. All original; nothing
 * here is from another game. Also drawn at build time, for the pictures of them on the
 * page (src/lib/pixelsvg.ts).
 */
import type { GearId, LevelId } from "../lib/levels";
import { FLOOR, type Pose, type Shot } from "./match";

export interface View {
  x: number;
  /** the feet */
  y: number;
  f: 1 | -1;
  pose: Pose;
  /** seconds in this pose, and since the fight began */
  t: number;
  time: number;
  /** Macet: how many of it are left */
  stack?: number;
}

type Ctx = CanvasRenderingContext2D;
type Pen = (lx: number, ly: number, w: number, h: number, color: string) => void;

/** A pen for one sprite: x forward from its middle, y up from its feet, mirrored when it faces left. */
function pen(c: Ctx, v: { x: number; y: number; f: 1 | -1 }): Pen {
  const ox = Math.round(v.x);
  const oy = Math.round(v.y);
  return (lx, ly, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(v.f > 0 ? ox + lx : ox - lx - w, oy + ly, w, h);
  };
}
/** a disc of radius r round (x, y), row by row; from and to: which rows of it */
function disc(R: Pen, x: number, y: number, r: number, color: string, from = -r, to = r) {
  for (let dy = from; dy < to; dy++) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - (dy + 0.5) ** 2)));
    if (half) R(x - half, y + dy, 2 * half, 1, color);
  }
}
/** a thin line from a to b */
function wire(R: Pen, ax: number, ay: number, bx: number, by: number, color: string, w = 1) {
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
  for (let i = 0; i <= n; i++) R(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), w, w, color);
}

/* ---------------------------------------------------------- a 3 × 5 font */

const GLYPHS: Record<string, number[]> = {
  T: [7, 2, 2, 2, 2], A: [2, 5, 7, 5, 5], N: [9, 13, 11, 9, 9], D: [6, 5, 5, 5, 6], I: [7, 2, 2, 2, 7], G: [3, 4, 5, 5, 3],
  S: [3, 4, 2, 1, 6], E: [7, 4, 6, 4, 7], Z: [7, 1, 2, 4, 7], "1": [2, 6, 2, 2, 7], "7": [7, 1, 2, 2, 2], "!": [2, 2, 2, 0, 2],
};
/** glyphs wider than 3: an N needs 4 to tell it from an M */
const WIDE: Record<string, number> = { N: 4 };
export function pixText(c: Ctx, s: string, x: number, y: number, color: string, k = 1) {
  c.fillStyle = color;
  let at = x;
  for (const ch of s) {
    const w = WIDE[ch] ?? 3;
    GLYPHS[ch]?.forEach((row, r) => {
      for (let b = 0; b < w; b++) if (row & (1 << (w - 1 - b))) c.fillRect(at + b * k, y + r * k, k, k);
    });
    at += (w + 1) * k;
  }
}

/* ---------------------------------------------------------- the stage */

type Rect = (x: number, y: number, w: number, h: number, color: string) => void;

/** what is painted on the cloth behind them, quiet enough to fight in front of: 22 to 298 across, 15 to 139 down */
const SCENES: Record<LevelId, (r: Rect) => void> = {
  // an alley at night, one window still lit
  nyamuk(r) {
    r(22, 12, 276, 128, "#2b2148");
    for (const [x, y] of [[40, 52], [74, 24], [110, 58], [168, 50], [214, 24], [284, 60], [142, 72]]) r(x, y, 1, 1, "#7d6f9c");
    disc(r, 252, 44, 11, "#57497a");
    disc(r, 252, 44, 9, "#d8cda6");
    r(248, 40, 3, 2, "#c2b58c");
    r(254, 46, 4, 2, "#c2b58c");
    for (const [x, w, h] of [[22, 46, 44], [74, 40, 34], [120, 52, 50], [178, 38, 38], [222, 44, 46], [270, 28, 36]]) {
      r(x, 139 - h, w, h, "#3b2b5a");
      for (let i = 0; i < 9; i++) r(x - 3 + i, 139 - h - 1 - i, w + 6 - 2 * i, 1, i % 3 ? "#54345e" : "#472c54"); // its roof tiles
      r(x + 6, 150 - h, 9, 11, "#241a3c");
      r(x + w - 16, 150 - h, 9, 11, "#241a3c");
    }
    r(143, 100, 11, 13, "#d79a55");
    r(148, 100, 1, 13, "#7a4f3a");
    r(143, 106, 11, 1, "#7a4f3a");
    for (let x = 60; x < 126; x++) r(x, 74 + Math.round(5 * Math.sin(((x - 60) / 66) * Math.PI)), 1, 1, "#6d5a86"); // the washing
    for (const [x, col] of [[70, "#6f5a90"], [84, "#8a5674"], [97, "#5a6a94"], [110, "#6f5a90"]] as const) r(x, 79, 9, 10, col);
  },
  // under the flyover, everybody stands
  macet(r) {
    r(22, 12, 276, 128, "#3a2350");
    r(22, 44, 276, 14, "#4d2f5e");
    r(22, 58, 276, 3, "#6a3f68");
    for (const [x, h] of [[34, 34], [62, 26], [96, 40], [128, 22], [172, 38], [204, 28], [236, 42], [272, 24]]) {
      r(x, 70 - h, 20, h, "#442a5a");
      for (let y = 74 - h; y < 66; y += 6) r(x + 4, y, 3, 2, "#a8704e"), r(x + 12, y, 3, 2, (x + y) % 5 ? "#5a3a66" : "#a8704e");
    }
    r(22, 70, 276, 9, "#5d4470");
    r(22, 70, 276, 1, "#8c6a92");
    r(22, 79, 276, 3, "#2c1b40");
    for (const x of [58, 156, 254]) r(x, 82, 12, 58, "#4a345e"), r(x, 82, 3, 58, "#5d4470");
    r(22, 104, 276, 36, "#2a1c3c");
    for (let row = 0; row < 3; row++)
      for (let x = 24 + row * 7; x < 292; x += 24 + row * 5) {
        const y = 100 + row * 12;
        r(x, y - row, 14 + row * 3, 8 + row, ["#4f3a68", "#5a4070", "#463262"][(x + row) % 3]);
        r(x + 3, y - 3 - row, 8 + row * 2, 4, "#33254a");
        r(x, y + 3, 2, 2, "#d8453a"); // brake lights
        r(x + 11 + row * 3, y + 3, 2, 2, "#d8453a");
      }
    r(110, 60, 3, 20, "#241636");
    r(107, 46, 9, 18, "#241636");
    r(109, 48, 5, 4, "#ff5a4a");
    r(109, 53, 5, 4, "#4a3a3a");
    r(109, 58, 5, 4, "#2f4a40");
  },
  // rain, and roofs that stand out of the water
  banjir(r) {
    r(22, 12, 276, 128, "#28305a");
    for (const [x, y, w] of [[22, 15, 70], [80, 20, 80], [150, 15, 96], [230, 21, 68]]) r(x, y, w, 12, "#3c4470"), r(x + 8, y + 12, w - 20, 4, "#353c66");
    for (let i = 0; i < 90; i++) {
      const [x, y] = [24 + ((i * 53) % 272), 34 + ((i * 37) % 72)];
      r(x, y, 1, 4, "#5666a0");
      r(x - 1, y + 4, 1, 3, "#5666a0");
    }
    for (const [x, w, h] of [[34, 50, 30], [104, 40, 22], [162, 56, 34], [238, 46, 26]]) {
      r(x, 112 - h, w, h, "#343060");
      for (let i = 0; i < 10; i++) r(x - 4 + i, 112 - h - i, w + 8 - 2 * i, 1, i % 3 ? "#7a4552" : "#693a4a");
      r(x + 8, 116 - h, 9, 9, "#241f46");
      r(x + w - 18, 116 - h, 9, 9, "#241f46");
    }
    r(22, 110, 276, 30, "#77604f");
    for (let i = 0; i < 26; i++) r(24 + ((i * 61) % 264), 113 + ((i * 7) % 24), 12, 1, i % 2 ? "#94796a" : "#665040");
    r(126, 105, 26, 6, "#e07a3c"); // a rubber boat, two in it
    r(123, 103, 5, 5, "#e07a3c");
    r(150, 103, 5, 5, "#e07a3c");
    r(131, 97, 5, 8, "#43508a");
    r(141, 97, 5, 8, "#a8546a");
    r(132, 93, 4, 4, "#b98a64");
    r(142, 93, 4, 4, "#b98a64");
  },
  // no light but one candle
  gelap(r) {
    r(22, 12, 276, 128, "#1c1638");
    for (const [x, w, h] of [[26, 40, 56], [70, 34, 44], [108, 46, 66], [160, 38, 50], [202, 44, 60], [250, 44, 48]]) {
      r(x, 139 - h, w, h, "#2a2148");
      for (let y = 145 - h; y < 128; y += 11) for (let wx = x + 5; wx < x + w - 6; wx += 10) r(wx, y, 5, 6, "#171230");
    }
    for (const x of [52, 146, 240]) {
      r(x, 44, 3, 95, "#120e26");
      r(x - 8, 50, 19, 2, "#120e26");
    }
    for (const [a, b] of [[22, 52], [52, 146], [146, 240], [240, 298]])
      for (let x = a; x < b; x++) r(x, 50 + Math.round(9 * Math.sin(((x - a) / (b - a)) * Math.PI)), 1, 1, "#120e26");
    r(213, 96, 5, 6, "#8a5a3a");
    r(215, 98, 1, 3, "#ffd166");
  },
  // eight in the morning, and the calendar knows
  senin(r) {
    r(22, 12, 276, 128, "#4a3158");
    r(34, 44, 74, 56, "#2f1f42");
    for (let y = 46; y < 98; y += 5) r(36, y, 70, 3, y < 62 ? "#e09a6a" : y < 80 ? "#c97a62" : "#a8605e"); // the blinds
    r(70, 44, 2, 56, "#2f1f42");
    r(214, 44, 52, 50, "#e9ddcc");
    r(214, 44, 52, 11, "#c8453c");
    pixText({ fillRect: (x: number, y: number, w: number, h: number) => r(x, y, w, h, "#fff4e6"), fillStyle: "" } as unknown as Ctx, "SENIN", 230, 47, "");
    for (let i = 0; i < 20; i++) r(219 + (i % 5) * 9, 60 + Math.floor(i / 5) * 8, 5, 4, i === 5 ? "#c8453c" : "#b9a894");
    for (const x of [126, 170]) {
      r(x, 104, 36, 4, "#7a5470");
      r(x + 3, 108, 3, 32, "#5a3c58");
      r(x + 30, 108, 3, 32, "#5a3c58");
      r(x + 8, 86, 20, 14, "#2a1c3c");
      r(x + 10, 88, 16, 10, "#7fa8b8");
      r(x + 16, 100, 4, 4, "#2a1c3c");
    }
    disc(r, 160, 58, 11, "#2a1c3c");
    disc(r, 160, 58, 9, "#e9ddcc");
    wire(r, 160, 58, 160, 51, "#2a1c3c");
    wire(r, 160, 58, 156, 62, "#2a1c3c");
  },
};

/** The stage of the ride's Tanding stop (Panggung.astro), up close: its steel frame, the cloth
 * of this level, the banner, the lamps in the level's colour, the crowd in front. Drawn once. */
export function drawBackdrop(c: Ctx, level: LevelId, color: string) {
  const r: Rect = (x, y, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  // the city at dusk, past the frame on both sides
  ["#2b1c4a", "#3c275c", "#5a3266", "#7d3a66", "#a44a63", "#c85c5e", "#e5795e", "#f59a62"].forEach((col, i) => r(0, i * 18, 320, 18, col));
  for (const [x, h] of [[0, 58], [9, 74], [302, 66], [312, 48]]) {
    r(x, 139 - h, 10, h, "#4a2a55");
    for (let y = 144 - h; y < 136; y += 6) if ((x + y) % 4) r(x + 3, y, 2, 3, "#ffc777");
  }
  // the painted cloth, and its folds
  SCENES[level](r);
  for (let x = 28; x < 296; x += 14) {
    r(x, 12, 3, 128, "rgba(255, 220, 240, 0.035)");
    r(x + 3, 12, 2, 128, "rgba(12, 4, 24, 0.16)");
  }
  // the frame: two pipes and their lacing, up both sides and along the top
  const [steel, shade] = ["#a7adbd", "#6d7088"];
  for (const x of [14, 297]) {
    for (let y = 8; y < 139; y++) r(x + 1 + Math.abs(((y - 8) % 14) - 7), y, 1, 1, shade);
    r(x, 6, 2, 133, steel);
    r(x + 7, 6, 2, 133, steel);
  }
  for (let x = 16; x < 304; x++) r(x, 7 + Math.abs(((x - 16) % 14) - 7), 1, 1, shade);
  r(14, 6, 292, 2, steel);
  r(14, 13, 292, 2, steel);
  // the banner
  r(121, 15, 1, 5, "#d9c7a6");
  r(198, 15, 1, 5, "#d9c7a6");
  r(117, 20, 86, 22, "#1a1020");
  r(118, 21, 84, 20, "#d4302a");
  r(120, 23, 80, 16, "#fff4e6");
  r(121, 24, 78, 14, "#d4302a");
  pixText(c, "TANDING", 131, 26, "#fff4e6", 2);
  // the deck: boards closer together further back
  r(0, 139, 320, 28, "#8d6044");
  r(0, 139, 320, 1, "#b9855a");
  [142, 146, 151, 158].forEach((y, i) => {
    r(0, y, 320, 1, "#75492f");
    for (let x = (i * 37) % 60; x < 320; x += 60) r(x, y - 3 - i, 1, 3 + i, "#75492f");
  });
  r(0, 166, 320, 3, "#d9a066");
  // the lamps under the frame, each with its cone and its pool on the boards
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(", ");
  for (const [from, to] of [[54, 86], [98, 132], [222, 188], [266, 234]]) {
    r(from - 1, 15, 2, 3, "#1a1020");
    r(from - 5, 18, 10, 6, "#4a3358");
    r(from - 5, 24, 10, 2, color);
    c.fillStyle = `rgba(${rgb}, 0.05)`;
    for (let y = 26; y < FLOOR; y++) {
      const t = (y - 26) / (FLOOR - 26);
      const w = 10 + 2 * Math.round(26 * t);
      c.fillRect(Math.round(from + (to - from) * t) - w / 2, y, w, 1);
    }
    c.fillStyle = `rgba(${rgb}, 0.12)`;
    for (let dy = -7; dy <= 7; dy++) {
      const w = 2 * Math.round(31 * Math.sqrt(1 - (dy / 8) ** 2));
      c.fillRect(to - w / 2, FLOOR + dy, w, 1);
    }
  }
  // the edge: footlights over the red and white skirt
  r(0, 169, 320, 11, "#eee2d4");
  for (let x = 0; x < 320; x += 20)
    for (let dy = 0; dy < 8; dy++) {
      const w = 2 * Math.round(9 * Math.sqrt(1 - (dy / 8) ** 2));
      r(x + 10 - w / 2, 169 + dy, w, 1, "#c62d28");
    }
  for (let x = 10; x < 320; x += 20) r(x - 1, 167, 3, 2, "#fff0c4");
  // the crowd, from behind: heads and shoulders, a hand up here, a phone filming there
  const dark = "#1d1030";
  for (let i = 0; i < 17; i++) {
    const x = i * 20 - 6 + ((i * 7) % 6);
    const y = 168 + ((i * 5) % 4);
    r(x + 5, y, 5, 8, dark);
    r(x + 4, y + 1, 7, 5, dark);
    r(x + 2, y + 8, 11, 1, dark);
    r(x, y + 9, 15, 12, dark);
    if (i % 5 === 2) {
      r(x + 13, y - 3, 2, 13, dark);
      r(x + 13, y - 5, 3, 3, dark);
    }
    if (i % 6 === 4) {
      r(x - 1, y - 2, 2, 12, dark);
      r(x - 2, y - 7, 4, 6, "#1a1020");
      r(x - 1, y - 6, 2, 4, "#cfe8ff");
    }
  }
}

/** the flood on the stage, over their feet, and over its edge */
export function drawWater(c: Ctx, time: number) {
  const y = FLOOR - 5;
  c.fillStyle = "rgba(122, 92, 62, 0.62)";
  c.fillRect(0, y, 320, 167 - y);
  for (let i = 0; i < 22; i++) {
    const x = Math.round((i * 47 + time * (6 + (i % 4) * 3)) % 350) - 20;
    c.fillStyle = i % 3 ? "rgba(201, 168, 120, 0.55)" : "rgba(240, 226, 196, 0.6)";
    c.fillRect(x, y + 1 + ((i * 11) % 18), 9 + (i % 3) * 4, 1);
  }
  c.fillStyle = "rgba(240, 226, 196, 0.55)";
  for (let x = 0; x < 320; x += 2) c.fillRect(x, y - (Math.sin(x * 0.11 + time * 3) > 0.35 ? 1 : 0), 2, 1);
  c.fillRect(0, 166, 320, 1);
  for (let i = 0; i < 26; i++) {
    c.fillStyle = i % 2 ? "rgba(201, 168, 120, 0.7)" : "rgba(160, 122, 80, 0.75)";
    const h = 5 + ((i * 7 + Math.floor(time * 7)) % 6);
    c.fillRect((i * 37) % 316, 167, 3 + (i % 3), h);
  }
}

/** The power cut: all of it dark, but for a little light around him and what his headlamp
 * reaches. x, y: the lamp, and which way it shines. */
export function drawDark(c: Ctx, dark: number, x: number, y: number, f: 1 | -1, lamp: boolean) {
  if (dark <= 0) return;
  const [NEAR, FAR, NIGHT] = [33, 158, 0.93];
  for (let row = 0; row < 180; row += 2) {
    // around him, down to his feet
    const round = Math.sqrt(Math.max(0, NEAR ** 2 - (row + 1 - y - 17) ** 2));
    // the beam opens downwards more than upwards, for the floor in front of him
    const dy = row + 1 - y;
    const from = Math.max(0, (Math.abs(dy) - 3) / (dy > 0 ? 0.62 : 0.3));
    const to = lamp && from < FAR ? Math.sqrt(Math.max(0, FAR ** 2 - dy ** 2)) : 0;
    const start = to ? Math.max(round, from) : round;
    /** from a to b px in front of him (below 0: behind) */
    const fill = (a: number, b: number, alpha: number) => {
      const l = Math.max(0, Math.round(f > 0 ? x + a : x - b));
      const r = Math.min(320, Math.round(f > 0 ? x + b : x - a));
      if (r <= l) return;
      c.fillStyle = `rgba(6, 4, 18, ${(alpha * dark).toFixed(3)})`;
      c.fillRect(l, row, r - l, 2);
    };
    fill(-400, -round, NIGHT);
    fill(-round, -round * 0.8, NIGHT * 0.45);
    if (start > round) fill(round * 0.8, round, NIGHT * 0.45), fill(round, start, NIGHT);
    if (to > start) {
      fill(start, start + 5, NIGHT * 0.4); // soft at its edges
      fill(Math.max(start, to * 0.74), to * 0.88, NIGHT * 0.35);
      fill(Math.max(start, to * 0.88), to, NIGHT * 0.65);
    }
    fill(Math.max(start, to), 400, NIGHT);
  }
}

/* ------------------------------------------------------------- Emir */

const E = {
  skin: "#c98d64", skinD: "#a8714f", hair: "#1b1418",
  cap: "#1d2b52", capL: "#2a3c6e", capD: "#121b38",
  jacket: "#6d84a3", jacketD: "#53698a", jacketL: "#8aa0bd",
  jeans: "#1f2d58", jeansD: "#17214a", cuff: "#3a4c82", selv: "#e8e0d0", red: "#c0392b",
  shoe: "#141016", sole: "#3a3340", n: "#f4efe6",
};
/** the champion's cap */
const GOLD = { cap: "#e8b43a", capL: "#ffe08a", capD: "#b5811c" };
const NONE: ReadonlySet<GearId> = new Set();

/** the swatter in his hand at (x, y): up, or forward for a punch */
function racket(R: Pen, x: number, y: number, forward: boolean) {
  const [frame, net, line, grip] = ["#ffd23f", "#d6ecff", "#8fb4e0", "#2f6fd6"];
  if (forward) {
    R(x, y, 5, 2, grip);
    R(x + 6, y - 5, 9, 1, frame);
    R(x + 5, y - 4, 11, 9, frame);
    R(x + 6, y + 5, 9, 1, frame);
    R(x + 6, y - 4, 9, 9, net);
    for (let i = 1; i < 9; i += 3) R(x + 6 + i, y - 4, 1, 9, line), R(x + 6, y - 4 + i, 9, 1, line);
  } else {
    R(x, y - 5, 2, 6, grip);
    R(x - 3, y - 17, 8, 1, frame);
    R(x - 4, y - 16, 10, 10, frame);
    R(x - 3, y - 6, 8, 1, frame);
    R(x - 3, y - 16, 8, 10, net);
    for (let i = 1; i < 8; i += 3) R(x - 3 + i, y - 16, 1, 10, line);
    for (let i = 2; i < 10; i += 3) R(x - 3, y - 16 + i, 8, 1, line);
  }
}

export function drawEmir(c: Ctx, v: View, gear: ReadonlySet<GearId> = NONE) {
  const R = pen(c, v);
  const { pose } = v;
  const cap = gear.has("libur") ? GOLD : E;
  const [boot, bootD, bootL] = ["#f2b632", "#a8741a", "#ffdc7a"];
  if (pose === "ko") {
    // flat on the floor, the cap beside him
    R(-22, -5, 6, 5, E.skin);
    R(-23, -6, 3, 6, E.hair);
    R(-16, -6, 15, 6, E.jacket);
    R(-1, -5, 16, 5, E.jeans);
    if (gear.has("bot")) R(11, -6, 7, 6, boot), R(16, -8, 3, 8, boot);
    else R(13, -5, 2, 5, E.cuff), R(15, -6, 4, 6, E.shoe);
    R(-34, -3, 8, 3, cap.cap);
    R(-27, -2, 3, 1, cap.capD);
    return;
  }
  const bob = pose === "idle" && Math.floor(v.time * 2) % 2 ? 1 : 0;
  const lean = pose === "hurt" ? -2 : pose === "kick" ? -2 : 0;
  const crouch = pose === "block" ? 1 : 0;
  const top = bob + crouch;
  const shoe = (lx: number, ly: number) => {
    if (gear.has("bot")) {
      R(lx, ly - 5, 5, 6, boot);
      R(lx, ly - 5, 5, 1, bootL);
      R(lx, ly, 7, 3, boot);
      R(lx, ly + 2, 7, 1, bootD);
      return;
    }
    R(lx, ly, 6, 3, E.shoe);
    R(lx, ly + 2, 6, 1, E.sole);
    R(lx + 2, ly, 2, 2, E.n); // the white N on its side
  };
  const leg = (lx: number, ly: number, h: number) => {
    R(lx, ly, 4, h, E.jeans);
    R(lx, ly + h - 3, 4, 1, E.cuff); // the rolled cuff, the selvedge showing
    R(lx, ly + h - 2, 4, 1, E.selv);
    R(lx + 3, ly + h - 2, 1, 1, E.red);
  };

  // legs
  if (pose === "air") {
    leg(-5, -16, 9);
    shoe(-6, -7);
    R(1, -18, 7, 4, E.jeans); // knee up
    leg(5, -16, 9);
    shoe(5, -7);
  } else if (pose === "kick") {
    leg(-6, -17, 14);
    shoe(-7, -3);
    R(0, -17, 15, 4, E.jeans);
    if (gear.has("bot")) {
      R(12, -18, 5, 6, boot);
      R(16, -20, 4, 9, boot);
      R(19, -20, 1, 9, bootD);
    } else {
      R(14, -17, 2, 4, E.selv);
      R(16, -19, 4, 7, E.shoe); // the sole forward
      R(19, -19, 1, 7, E.sole);
    }
  } else {
    const step = pose === "walk" ? Math.round(Math.sin(v.time * 14) * 2) : 0;
    const spread = pose === "idle" || pose === "block" ? 2 : 0;
    leg(-5 - spread - step, -17 + crouch, 14 - crouch);
    shoe(-6 - spread - step, -3);
    leg(1 + spread + step, -17 + crouch, 14 - crouch);
    shoe(1 + spread + step, -3);
  }

  // the back arm, behind the body
  const T = -32 + top; // top of the jacket
  if (pose === "win") R(-6 + lean, T + 2, 3, 11, E.jacketD);
  else if (pose === "hurt") R(-9, T + 1, 5, 3, E.jacketD);
  else R(-3 + lean, T + 2, 5, 3, E.jacketD);

  // the jacket
  R(-6 + lean, T, 12, 15, E.jacket);
  R(-6 + lean, T, 3, 15, E.jacketD);
  R(1 + lean, T + 1, 1, 13, E.jacketD); // its zip
  R(-4 + lean, T - 1, 8, 2, E.jacketL); // the collar
  R(-6 + lean, T + 14, 12, 1, E.jacketD);

  // the head, and the navy polo cap
  const hx = lean + (pose === "hurt" ? -1 : 0);
  const H = T - 9;
  R(-1 + hx, T - 2, 3, 2, E.skinD);
  R(-3 + hx, H, 8, 8, E.skin);
  R(-4 + hx, H, 3, 7, E.hair);
  R(-1 + hx, H + 3, 1, 2, E.skinD); // ear
  if (pose === "hurt") R(2 + hx, H + 3, 3, 1, E.hair);
  else R(3 + hx, H + 3, 1, 1, E.hair); // eye
  R(2 + hx, H + 1, 3, 1, E.hair);
  R(3 + hx, H + 6, 2, 1, E.skinD);
  R(-4 + hx, H - 3, 9, 4, cap.cap);
  R(-3 + hx, H - 3, 7, 1, cap.capL);
  R(5 + hx, H, 5, 1, cap.capD); // its brim
  if (gear.has("senter")) {
    R(-4 + hx, H - 1, 9, 1, "#2a2430"); // the strap
    R(4 + hx, H - 3, 3, 3, "#fff2b8");
    R(7 + hx, H - 2, 1, 1, "#fff");
  }

  // the front arm
  const S = T + 2; // shoulder
  const swatter = gear.has("raket");
  switch (pose) {
    case "punch":
      if (swatter) {
        R(3 + lean, S, 9, 3, E.jacket);
        R(12 + lean, S - 1, 4, 4, E.skin);
        racket(R, 15 + lean, S, true);
      } else {
        R(3 + lean, S, 13, 3, E.jacket);
        R(16 + lean, S - 1, 4, 4, E.skin);
      }
      break;
    case "horn":
      // the rubber-bulb horn of an old bajaj, in both hands
      R(3, S, 8, 3, E.jacket);
      R(3, S + 4, 8, 3, E.jacketD);
      R(10, S - 1, 3, 8, E.skin);
      R(8, S + 1, 4, 4, "#2a2430");
      R(13, S + 1, 5, 3, "#e8b43a");
      R(18, S - 1, 2, 7, "#e8b43a");
      R(20, S - 3, 2, 11, "#ffe08a");
      break;
    case "block":
      if (swatter) racket(R, 9, S - 2, false);
      R(4, S - 9, 3, 11, E.jacket);
      R(6, S - 7, 3, 10, E.jacketL);
      R(5, S - 11, 4, 3, E.skin);
      break;
    case "win":
      R(3, S - 18, 3, 19, E.jacket);
      R(2, S - 21, 5, 3, E.skin); // what is in his hand: drawPrize
      break;
    case "hurt":
      R(4, S, 5, 3, E.jacket);
      R(8, S - 2, 3, 3, E.skin);
      if (swatter) racket(R, 10, S - 1, false);
      break;
    case "air":
      if (swatter) racket(R, 4, S - 7, false);
      R(3, S - 4, 3, 7, E.jacket);
      R(3, S - 7, 3, 3, E.skin);
      break;
    default: {
      // guard up: fists at the chin
      const sway = pose === "walk" ? Math.round(Math.sin(v.time * 14)) : 0;
      if (swatter) racket(R, 11 + lean, S - 1 + sway, false);
      R(3 + lean, S, 3, 6, E.jacket);
      R(5 + lean, S + sway, 5, 3, E.jacket);
      R(9 + lean, S - 2 + sway, 3, 3, E.skin);
      R(1 + lean, S - 3, 3, 3, E.skin);
    }
  }
}

/* ------------------------------------------------------ what he wins */

/** each 20 × 20, from its top left */
const GEAR_ART: Record<GearId, (R: Pen) => void> = {
  raket(R) {
    const [frame, net, line, grip] = ["#ffd23f", "#d6ecff", "#8fb4e0", "#2f6fd6"];
    disc(R, 12, 7, 7, frame);
    disc(R, 12, 7, 5, net);
    for (let i = -4; i < 5; i += 3) R(12 + i, 3, 1, 8, line), R(8, 7 + i, 8, 1, line);
    for (let i = 0; i < 6; i++) R(5 - i, 13 + i, 3, 2, i < 1 ? frame : grip);
    R(3, 14, 1, 1, "#ff5a4a");
  },
  bot(R) {
    const [boot, dark, light] = ["#f2b632", "#a8741a", "#ffdc7a"];
    for (const [x, y] of [[8, 1], [2, 4]]) {
      R(x, y, 6, 11, boot);
      R(x, y, 6, 2, light);
      R(x, y + 10, 10, 4, boot);
      R(x + 6, y + 10, 4, 1, light);
      R(x, y + 14, 10, 2, dark);
      R(x + 5, y + 3, 1, 7, dark);
    }
  },
  senter(R) {
    R(1, 6, 15, 3, "#d4302a");
    R(1, 9, 15, 2, "#8f1f1b");
    R(0, 7, 2, 5, "#8f1f1b");
    R(8, 3, 8, 9, "#4a4458");
    R(8, 3, 8, 1, "#7a7490");
    disc(R, 13, 8, 4, "#cfd3df");
    disc(R, 13, 8, 3, "#fff2b8");
    R(18, 3, 2, 1, "#fff2b8");
    R(18, 8, 2, 1, "#fff2b8");
    R(18, 13, 2, 1, "#fff2b8");
    R(5, 13, 8, 2, "#8f1f1b");
  },
  kopi(R) {
    R(6, 0, 1, 2, "#e8dfd6");
    R(7, 2, 1, 2, "#e8dfd6");
    R(11, 1, 1, 2, "#e8dfd6");
    R(10, 3, 1, 2, "#e8dfd6");
    R(4, 6, 11, 10, "#dfeaf2"); // a glass, as at a warung
    R(5, 7, 9, 8, "#4a2a1c");
    R(5, 7, 9, 1, "#8a5a3a");
    R(6, 8, 1, 6, "#7a4a30");
    R(15, 8, 3, 1, "#dfeaf2");
    R(17, 9, 1, 3, "#dfeaf2");
    R(15, 12, 3, 1, "#dfeaf2");
    R(1, 16, 17, 2, "#f4efe6");
    R(3, 18, 13, 1, "#b9a894");
  },
  libur(R) {
    R(2, 2, 16, 17, "#f7f2ea");
    R(2, 2, 16, 5, "#d4302a");
    R(5, 0, 2, 4, "#8a8296");
    R(13, 0, 2, 4, "#8a8296");
    // 17, in red: a day off that every Indonesian knows
    R(6, 9, 2, 8, "#d4302a");
    R(5, 10, 1, 2, "#d4302a");
    R(10, 9, 5, 2, "#d4302a");
    R(13, 11, 2, 2, "#d4302a");
    R(12, 13, 2, 4, "#d4302a");
  },
};
/** something he has won, on a 20 × 20 square from (x, y) */
export function drawGear(c: Ctx, id: GearId, x: number, y: number) {
  GEAR_ART[id](pen(c, { x, y, f: 1 }));
}
/** the prize over his raised hand, in its light */
export function drawPrize(c: Ctx, id: GearId, v: View) {
  const [x, y] = [Math.round(v.x + v.f * 4), Math.round(v.y) - 74];
  const k = Math.min(1, v.t * 4);
  c.fillStyle = "rgba(255, 224, 138, 0.9)";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    for (let d = 15; d < 15 + 8 * k; d += 1) c.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + 10 + Math.sin(a) * d), 1, 1);
  }
  c.fillStyle = "rgba(255, 244, 214, 0.22)";
  for (let dy = -14; dy < 14; dy++) {
    const half = Math.round(Math.sqrt(196 - (dy + 0.5) ** 2));
    c.fillRect(x - half, y + 10 + dy, half * 2, 1);
  }
  drawGear(c, id, x - 10, y);
}

/* ---------------------------------------------------------- the five */

/** two eyes that mean it: white, looking ahead, the brow down; shut when it hurts */
function eyes(R: Pen, x: number, y: number, w: number, h: number, gap: number, shut: boolean, brow = "#1b1418") {
  for (const ex of [x, x + w + gap]) {
    if (shut) {
      R(ex, y + Math.floor(h / 2), w, 1, brow);
      continue;
    }
    R(ex, y, w, h, "#fff");
    R(ex + w - 2, y + Math.floor(h / 2) - 1, 2, 2, "#1b1418");
    R(ex, y - 1, w, 1, brow);
  }
  if (!shut) R(x + w - 1, y, 1, 1, brow), R(x + w + gap, y, 1, 1, brow);
}
/** eyes of someone who is down */
function crosses(R: Pen, x: number, y: number, gap: number, color = "#1b1418") {
  for (const ex of [x, x + gap]) for (let i = 0; i < 3; i++) R(ex + i, y + i, 1, 1, color), R(ex + 2 - i, y + i, 1, 1, color);
}

/** Nyamuk: the striped one, as large as a cat */
function drawNyamuk(c: Ctx, v: View) {
  const R = pen(c, v);
  const [body, dark, band, blood, limb] = ["#7a6ea6", "#4c4274", "#f4eeff", "#e0483e", "#b3a8d8"];
  if (v.pose === "ko") {
    // on its back, legs up
    R(-15, -3, 11, 3, "#cfe8ff");
    R(-10, -7, 16, 6, body);
    for (const x of [-8, -4, 0]) R(x, -7, 2, 6, band);
    R(6, -8, 6, 6, body);
    crosses(R, 7, -7, 0);
    for (const x of [-6, -2, 3]) R(x, -13, 1, 6, limb), R(x + 1, -14, 2, 1, limb);
    R(12, -4, 5, 1, limb);
    return;
  }
  const tired = v.pose === "low" || v.pose === "hurt";
  const flap = Math.floor(v.time * (tired ? 7 : 20)) % 2;
  const dive = v.pose === "dive";
  // the wings, behind
  c.globalAlpha *= 0.82;
  if (flap) {
    R(-14, -30, 9, 3, "#cfe8ff");
    R(-12, -27, 11, 4, "#dff1ff");
    R(-7, -23, 7, 3, "#cfe8ff");
  } else {
    R(-19, -21, 9, 3, "#cfe8ff");
    R(-16, -24, 13, 4, "#dff1ff");
    R(-9, -20, 8, 2, "#cfe8ff");
  }
  c.globalAlpha /= 0.82;
  // legs, long and bent
  const drop = tired ? 2 : 0;
  for (const [x, k] of [[3, 1], [0, 0], [-3, -1]]) {
    R(x, -11, 1, 5 + drop, limb);
    R(x + k * 2, -6 + drop, 1, 5, limb);
    R(x + Math.min(0, k * 2), -7 + drop, 3, 1, limb);
  }
  // the belly: bands, and red once it has had enough
  for (let i = 0; i < 7; i++) {
    const [x, y] = [-7 - i * 2, dive ? -17 - Math.floor(i / 2) : -16 + i];
    const h = [7, 7, 7, 6, 5, 4, 2][i];
    R(x, y, 2, h, i % 2 ? band : body);
    if (i > 0 && i < 5 && !(i % 2)) R(x, y + h - 3, 2, 3, blood);
  }
  R(-5, -20, 9, 10, body);
  R(-4, -21, 6, 1, dark);
  R(-5, -12, 9, 2, dark);
  R(-3, -18, 2, 3, band);
  // the head, the needle
  R(4, -19, 8, 8, body);
  R(4, -20, 6, 1, dark);
  if (tired) {
    R(7, -16, 4, 1, "#1b1418");
    if (v.pose === "low") R(13, -23, 2, 3, "#8fd0ff"), R(12, -21, 4, 2, "#8fd0ff"); // out of breath
  } else {
    R(6, -19, 6, 5, "#fff");
    R(9, -18, 3, 3, blood);
    R(10, -17, 1, 1, "#1b1418");
    R(6, -20, 6, 1, "#1b1418");
  }
  const tip = v.pose === "windup" || v.pose === "call" ? 0 : 1;
  for (let i = 0; i < 4; i++) R(12 + i * 2, -13 + i * tip, 2, 1, i > 2 ? "#ffb0a4" : limb);
  R(9, -22, 1, 3, limb);
  R(11, -23, 1, 3, limb);
}

/** the angkot, 38 wide, wheels at y */
function angkot(R: Pen, y: number, shut: boolean, lights: boolean) {
  R(-20, y - 18, 38, 14, "#4fb3dc");
  R(-19, y - 19, 34, 1, "#a6e0f7");
  R(-20, y - 8, 38, 3, "#f4a13c");
  R(-17, y - 16, 8, 7, "#21324a");
  R(-7, y - 16, 8, 7, "#21324a");
  R(-14, y - 13, 4, 4, "#c98d64"); // a passenger
  R(3, y - 17, 13, 8, "#21324a");
  eyes(R, 4, y - 15, 5, 5, 1, shut);
  R(17, y - 12, 2, 4, lights ? "#fff2b8" : "#ffd166");
  if (lights) R(19, y - 13, 3, 6, "rgba(255, 242, 184, 0.45)");
  R(16, y - 6, 5, 3, "#d8dce8"); // the bumper
  for (const x of [-15, 6]) R(x, y - 6, 8, 6, "#1a1322"), R(x + 1, y - 7, 6, 1, "#1a1322"), R(x + 3, y - 4, 2, 2, "#d8dce8");
}
/** the red car, 34 wide */
function sedan(R: Pen, x: number, y: number, shut: boolean) {
  R(x - 17, y - 10, 34, 7, "#e0483e");
  R(x - 11, y - 16, 20, 6, "#e0483e");
  R(x - 10, y - 17, 18, 1, "#ff8a78");
  R(x - 9, y - 15, 7, 5, "#21324a");
  R(x - 1, y - 15, 10, 6, "#21324a");
  eyes(R, x, y - 14, 4, 4, 1, shut);
  R(x + 16, y - 9, 2, 3, "#ffd166");
  R(x - 17, y - 9, 2, 3, "#8f1f1b");
  for (const w of [-12, 6]) R(x + w, y - 5, 6, 5, "#1a1322"), R(x + w + 2, y - 3, 2, 2, "#d8dce8");
}
/** an ojol on his scooter, 20 wide: jacket, and helmet in a darker shade of it */
function scooter(R: Pen, x: number, y: number, [jacket, helmet, box]: string[]) {
  for (const w of [-9, 5]) R(x + w, y - 5, 5, 5, "#1a1322"), R(x + w + 2, y - 3, 1, 1, "#d8dce8");
  R(x - 8, y - 8, 12, 3, "#d8dce8"); // the scooter
  R(x + 5, y - 13, 2, 9, "#d8dce8");
  R(x + 7, y - 12, 1, 2, "#fff2b8");
  R(x + 3, y - 14, 3, 1, "#1a1322");
  R(x - 10, y - 16, 7, 7, box);
  R(x - 10, y - 14, 7, 1, "#fff4e6");
  R(x - 3, y - 15, 5, 7, jacket);
  R(x + 1, y - 14, 4, 2, jacket);
  R(x - 1, y - 9, 5, 2, "#21324a"); // his legs
  R(x - 3, y - 21, 6, 6, helmet);
  R(x + 1, y - 19, 3, 2, "#cfe8ff");
  R(x + 1, y - 17, 2, 2, "#c98d64");
}
const RIDERS = [["#35c274", "#1f7a48", "#f2b632"], ["#f58a4a", "#b2491c", "#4a7be0"], ["#6f9bf0", "#2f55b0", "#e0483e"]];

/** Macet: whatever stands in the way, on top of each other */
function drawMacet(c: Ctx, v: View) {
  const R = pen(c, v);
  const stack = v.stack ?? 3;
  if (v.pose === "ko") {
    // no wheels left, steam out of it
    R(-20, -14, 38, 14, "#4fb3dc");
    R(-19, -15, 34, 1, "#a6e0f7");
    R(-20, -4, 38, 3, "#f4a13c");
    R(-17, -12, 8, 6, "#21324a");
    R(-7, -12, 8, 6, "#21324a");
    R(3, -13, 13, 8, "#21324a");
    crosses(R, 5, -11, 6, "#fff");
    R(-32, -7, 7, 7, "#1a1322");
    R(-30, -5, 3, 3, "#d8dce8");
    R(22, -4, 9, 4, "#1a1322");
    for (const [x, y] of [[12, -20], [15, -24], [11, -28]]) R(x, y, 4, 3, "#cfc4d8");
    return;
  }
  const shut = v.pose === "hurt";
  const lean = v.pose === "shove" ? 5 : v.pose === "windup" ? -4 : 0;
  const sway = (i: number) => Math.round(Math.sin(v.time * 3 + i) * (i ? 1 : 0));
  const jog = v.pose === "walk" ? Math.floor(v.time * 8) % 2 : 0;
  const L: Pen = (x, y, w, h, col) => R(x + lean, y, w, h, col);
  // its smoke
  for (let i = 0; i < 3; i++) R(-24 - i * 4 - (Math.floor(v.time * 6) % 3), -5 - i * 2, 4, 3, ["#8d8398", "#756b82", "#5d546b"][i]);
  angkot(L, 0, shut, v.pose === "windup" || v.pose === "call");
  if (stack > 1) sedan(R, Math.round(lean * 0.4) + sway(1), -18 - jog, shut);
  if (stack > 2) scooter(R, Math.round(lean * 0.1) + sway(2), -35 - jog, RIDERS[0]);
}

/** a rubber sandal: the flood always brings one */
function sandal(R: Pen, x: number, y: number, color = "#3f8ee0") {
  R(x, y, 10, 3, color);
  R(x + 1, y + 3, 8, 1, "#24569a");
  R(x + 5, y - 2, 1, 2, "#fff4e6");
  R(x + 4, y - 1, 3, 1, "#fff4e6");
}
/** Banjir: a wave that has got up */
function drawBanjir(c: Ctx, v: View) {
  const R = pen(c, v);
  const [deep, water, light, foam] = ["#7c5b3c", "#a07a50", "#c9a273", "#f3e6ca"];
  const s = (i: number, k = 1) => Math.round(Math.sin(v.time * 4 + i) * k);
  if (v.pose === "ko" || v.pose === "away") {
    // a puddle, or what is left to see of it: rings and bubbles
    const w = v.pose === "ko" ? 27 : 17;
    R(-w, -3, 2 * w, 3, water);
    R(-w + 4, -4, 2 * w - 8, 1, light);
    R(-w - 5, -1, 8, 1, foam);
    R(w - 3, -1, 8, 1, foam);
    if (v.pose === "ko") {
      crosses(R, -3, -8, 7, foam);
      sandal(R, 12, -6);
    } else for (const i of [0, 1, 2, 3]) R(-9 + i * 5, -6 - ((Math.floor(v.time * 9) + i * 3) % 9), 2, 2, foam);
    return;
  }
  const lean = v.pose === "shove" ? 7 : v.pose === "windup" ? -5 : v.pose === "hurt" ? -4 : v.pose === "throw" ? 4 : 0;
  const tall = v.pose === "slam" ? 58 : v.pose === "windup" ? 48 : 44;
  for (let i = 0; i < tall / 2; i++) {
    const t = i / (tall / 2);
    const w = Math.round(38 * (1 - t) ** 0.55 + 7);
    const x = Math.round(-w / 2 + (t * t * 9 + lean * t) + s(i * 0.5) * (i > 2 ? 1 : 0));
    const y = -2 - i * 2;
    R(x, y, w, 2, i % 6 === 4 ? light : i % 6 === 1 ? deep : water);
    R(x + w - 3, y, 3, 2, light);
    R(x, y, 2, 2, deep);
  }
  // the crest curls over, and drips
  const cx = 9 + lean;
  const top = -tall;
  R(cx - 13, top - 2, 17, 4, foam);
  R(cx - 8, top - 4, 12, 2, foam);
  R(cx + 2, top, 9, 5, foam);
  R(cx + 8, top + 4, 5, 5, foam);
  R(cx + 10, top + 9, 2, 3 + s(0, 2), light);
  R(-20, -4, 7, 3, foam);
  R(15, -4, 8, 3, foam);
  // its face
  const F = Math.round(-tall * 0.68);
  eyes(R, Math.round(lean * 0.5), F, 6, 7, 2, v.pose === "hurt", "#3f2a1a");
  if (v.pose !== "hurt") R(2 + Math.round(lean * 0.4), F + 11, 11, v.pose === "windup" || v.pose === "slam" ? 5 : 2, "#4a3120");
  else R(4, F + 12, 6, 2, "#4a3120");
  // what it took along
  sandal(R, -13 + Math.round(lean * 0.2), -15 + s(1, 2));
  const bx = -14 + Math.round(lean * 0.5);
  R(bx, -25 + s(3, 2), 6, 6, "#d4453a");
  R(bx - 1, -26 + s(3, 2), 8, 1, "#ff8a78");
  R(8, -10 + s(5, 2), 3, 6, "#4fae7a");
  R(9, -12 + s(5, 2), 1, 2, "#d8dce8");
  if (v.pose === "windup" || v.pose === "throw") R(16 + lean, F - 2, 8, 6, light), R(22 + lean, F - 5, 5, 6, foam);
  if (v.pose === "slam") for (const d of [-1, 1]) for (let i = 0; i < 4; i++) R(d * (14 + i * 5) - 2, -30 - i * 7 + Math.round(v.t * 90), 4, 5, i % 2 ? foam : light);
}

/** Gelap: a pole that nobody has looked after */
function drawGelap(c: Ctx, v: View) {
  const R = pen(c, v);
  const [pole, poleD, box, boxL, cable] = ["#9a8678", "#6f5f56", "#66768a", "#9db0c4", "#221a30"];
  if (v.pose === "away") return;
  if (v.pose === "ko") {
    // broken in two, its box on the floor
    R(-30, -5, 26, 5, pole);
    R(-30, -2, 26, 2, poleD);
    wire(R, -4, -4, 8, -12, pole, 3);
    R(6, -14, 18, 14, box);
    R(6, -14, 18, 1, boxL);
    crosses(R, 9, -10, 7, "#fff");
    R(-24, -12, 3, 8, poleD);
    wire(R, -20, -5, -8, -1, cable);
    return;
  }
  const lean = v.pose === "hurt" ? -3 : v.pose === "strike" ? 3 : 0;
  const hop = v.pose === "walk" ? Math.abs(Math.round(Math.sin(v.time * 10) * 2)) : 0;
  const O: Pen = (x, y, w, h, col) => R(x, y - hop, w, h, col);
  O(-7, -4, 14, 4, "#574a58");
  O(-3, -30, 6, 27, pole);
  O(-3, -30, 2, 27, poleD);
  O(-3 + lean, -56, 6, 27, pole);
  O(-3 + lean, -56, 2, 27, poleD);
  // the arm across, its insulators, the cables that nobody dares to touch
  O(-15 + lean, -51, 30, 3, poleD);
  for (const x of [-14, -5, 5, 12]) O(x + lean, -54, 3, 3, "#d6ecff");
  const s = Math.round(Math.sin(v.time * 3) * 2);
  wire(O, -13 + lean, -49, -17 + s, -28, cable);
  wire(O, -17 + s, -28, -13, -14, cable);
  wire(O, -9 + lean, -49, -11 - s, -22, cable);
  wire(O, -11 - s, -22, -6, -9, cable);
  wire(O, 8 + lean, -49, 9 + s, -24, cable);
  // the box is its face
  O(-10 + lean, -46, 20, 17, box);
  O(-10 + lean, -46, 20, 1, boxL);
  O(-10 + lean, -46, 1, 17, boxL);
  O(-10 + lean, -30, 20, 1, "#46546a");
  for (let i = 0; i < 4; i++) O(-12 + lean, -43 + i * 4, 2, 2, "#46546a"), O(10 + lean, -43 + i * 4, 2, 2, "#46546a");
  if (v.pose === "hurt") O(-5 + lean, -40, 5, 1, "#1b1418"), O(3 + lean, -40, 5, 1, "#1b1418");
  else drawEyes(O, lean);
  for (let i = 0; i < 6; i++) O(-5 + lean + i * 2, -34 + (i % 2), 2, 1, "#1b1418"); // a mouth like a warning sign
  // the loose cable is its arm, live at the end
  const live = (x: number, y: number) => {
    O(x - 1, y - 1, 3, 3, "#fff2b8");
    if (Math.floor(v.time * 8) % 2) O(x + 2, y - 3, 1, 2, "#ffd166"), O(x - 3, y + 2, 2, 1, "#ffd166");
    else O(x + 3, y + 1, 2, 1, "#ffd166"), O(x - 2, y - 4, 1, 2, "#ffd166");
  };
  if (v.pose === "strike") {
    wire(O, 14 + lean, -49, 26, -36, cable, 2);
    wire(O, 26, -36, 37, -26, cable, 2);
    live(38, -26);
  } else if (v.pose === "windup") {
    wire(O, 14 + lean, -49, 8, -64, cable, 2);
    wire(O, 8, -64, -6, -68, cable, 2);
    live(-7, -68);
  } else if (v.pose === "throw") {
    wire(O, 14 + lean, -49, 20, -20, cable, 2);
    wire(O, 20, -20, 17, -4, cable, 2);
    live(17, -4);
  } else {
    wire(O, 14 + lean, -49, 18 + s, -30, cable, 2);
    wire(O, 18 + s, -30, 15, -15, cable, 2);
    live(15, -14);
  }
}
/** its eyes, which also show in the dark */
function drawEyes(O: Pen, lean: number) {
  O(-6 + lean, -42, 6, 4, "#ff5a4a");
  O(3 + lean, -42, 6, 4, "#ff5a4a");
  O(-3 + lean, -41, 2, 2, "#fff2b8");
  O(6 + lean, -41, 2, 2, "#fff2b8");
}
/** what is to be seen of Gelap where no light falls, 0 to 1 */
export function drawGlow(c: Ctx, v: View, k: number) {
  if (k <= 0 || v.pose === "away" || v.pose === "ko" || v.pose === "hurt") return;
  c.globalAlpha = k;
  drawEyes(pen(c, v), v.pose === "strike" ? 3 : 0);
  c.globalAlpha = 1;
}

/** Senin: an alarm clock in office shoes */
function drawSenin(c: Ctx, v: View) {
  const R = pen(c, v);
  const [red, redD, face, brass, brassD, ink] = ["#e0483e", "#a32d27", "#fff4e6", "#ffd166", "#c9952f", "#2a1730"];
  /** the clock itself, its middle at (x, y) */
  const clock = (x: number, y: number, ring = 0) => {
    for (const d of [-1, 1]) {
      disc(R, x + d * 11 + (ring ? d : 0), y - 16, 7, brass, -7, 0);
      R(x + d * 11 - 7 + (ring ? d : 0), y - 17, 14, 2, brassD);
    }
    R(x - 1, y - 24 + ring, 3, 7, brassD);
    R(x - 3, y - 26 + ring, 7, 3, brass);
    disc(R, x, y, 18, red);
    disc(R, x, y, 18, redD, 11, 18);
    disc(R, x, y, 14, face);
    for (const [tx, ty] of [[-1, -13], [-1, 11], [-13, -1], [11, -1]]) R(x + tx, y + ty, 2, 2, "#b9a894");
  };
  /** the day, always the right way round */
  const day = (x: number, y: number) => pixText(c, "SEN", Math.round(v.x) + v.f * x - 6, Math.round(v.y) + y, "#a32d27");
  if (v.pose === "ko") {
    clock(0, -16);
    crosses(R, -8, -20, 12, ink);
    R(-4, -10, 9, 2, ink);
    for (const [x, y] of [[21, -4], [24, -8], [27, -3], [30, -7]]) R(x, y, 3, 1, brass), R(x + 2, y, 1, 4, brass); // a spring
    R(-31, -3, 9, 3, "#1a1322");
    return;
  }
  if (v.pose === "snooze") {
    // it lies down again, for five minutes
    clock(0, -17);
    R(-9, -20, 6, 1, ink);
    R(3, -20, 6, 1, ink);
    R(-2, -12, 5, 3, ink);
    const up = Math.floor(v.time * 2) % 3;
    pixText(c, "Z", Math.round(v.x) + v.f * 22 - 2, Math.round(v.y) - 40 - up * 3, "#fff4e6", 1);
    pixText(c, "Z", Math.round(v.x) + v.f * 30 - 3, Math.round(v.y) - 54 - up * 3, "#fff4e6", 2);
    return;
  }
  const lean = v.pose === "hurt" ? -3 : v.pose === "strike" ? 4 : 0;
  const step = v.pose === "walk" ? Math.round(Math.sin(v.time * 9) * 3) : 0;
  const slam = v.pose === "slam";
  const drop = slam ? 5 : 0;
  // legs in office trousers, the tie between them
  R(-9 - step, -14 + drop, 4, 12 - drop, "#3a3f5e");
  R(5 + step, -14 + drop, 4, 12 - drop, "#3a3f5e");
  R(-11 - step, -3, 9, 3, "#1a1322");
  R(4 + step, -3, 9, 3, "#1a1322");
  // the back hand holds its case
  R(-23 + lean, -31 + drop, 6, 3, redD);
  R(-25 + lean, -30 + drop, 3, 9, redD);
  R(-31 + lean, -21 + drop, 14, 10, "#8a5a3a");
  R(-31 + lean, -17 + drop, 14, 1, "#5f3b24");
  R(-26 + lean, -23 + drop, 4, 2, "#5f3b24");
  clock(lean, -31 + drop, slam ? Math.floor(v.time * 16) % 2 : 0);
  if (v.pose === "hurt") {
    R(-9 + lean, -35, 6, 1, ink);
    R(3 + lean, -35, 6, 1, ink);
    R(-3 + lean, -27, 6, 2, ink);
  } else {
    eyes(R, -8 + lean, -38 + drop, 6, 6, 3, false, ink);
    R(-4 + lean, -28 + drop, 9, slam || v.pose === "windup" ? 3 : 1, ink);
  }
  day(lean, -24 + drop);
  R(-2 + lean, -14 + drop, 4, 2, "#3f8ee0");
  R(-1 + lean, -12 + drop, 3, 8, "#3f8ee0");
  // the front hand: a mallet, or the mail
  if (v.pose === "windup") {
    R(16 + lean, -36, 4, 4, red);
    R(18 + lean, -52, 3, 18, "#d9b98a");
    R(12 + lean, -62, 15, 11, "#8a5a3a");
    R(12 + lean, -62, 15, 2, "#b07a4e");
  } else if (v.pose === "strike") {
    R(16 + lean, -33, 5, 4, red);
    R(20 + lean, -31, 14, 3, "#d9b98a");
    R(31 + lean, -38, 10, 17, "#8a5a3a");
    R(31 + lean, -38, 10, 2, "#b07a4e");
  } else if (v.pose === "throw") {
    R(16 + lean, -36, 9, 3, red);
    R(24 + lean, -40, 9, 6, face);
    R(28 + lean, -38, 1, 2, red);
  } else {
    R(16 + lean, -31 + drop, 7, 3, red);
    R(21 + lean, -33 + drop, 4, 6, redD);
  }
  if (slam)
    for (const d of [-1, 1]) for (const k of [0, 5]) R(d * (22 + k) + (d < 0 ? -1 : 0), -52 - (k ? 2 : 0) + drop, 1, 6 + (k ? 4 : 0), "#fff2b8");
}

const FOES: Record<LevelId, (c: Ctx, v: View) => void> = { nyamuk: drawNyamuk, macet: drawMacet, banjir: drawBanjir, gelap: drawGelap, senin: drawSenin };
export function drawFoe(c: Ctx, id: LevelId, v: View) {
  FOES[id](c, v);
}

/* ---------------------------------------------------- what comes flying */

export function drawShot(c: Ctx, s: Shot, horn: 1 | -1) {
  const f = s.vx < 0 ? -1 : 1;
  if (s.kind === "horn") {
    // TIN TIIIN: rings that spread from his hands
    const k = s.t / s.life;
    for (let i = 0; i < 7; i++) {
      const d = 14 + i * 34 + k * 60;
      if (d > 320) continue;
      const half = Math.min(31, 8 + d * 0.22);
      c.fillStyle = `rgba(255, ${210 + i * 5}, ${120 + i * 12}, ${(0.95 * (1 - k) * (1 - i * 0.08)).toFixed(3)})`;
      for (let y = -Math.round(half); y <= half; y++) {
        const bow = Math.round((1 - (y / half) ** 2) * half * 0.45);
        c.fillRect(Math.round(s.x + horn * (d + bow)) - 1, Math.round(s.y + 34 + y), 3, 1);
      }
    }
    return;
  }
  const R = pen(c, { x: s.x, y: s.y + s.h, f });
  const beat = Math.floor(s.t * 10) % 2;
  switch (s.kind) {
    case "little":
      R(-4, beat ? -9 : -7, 6, 2, "#cfe8ff");
      R(-3, -5, 6, 3, "#7a6ea6");
      R(-1, -5, 1, 3, "#f4eeff");
      R(3, -5, 2, 2, "#e0483e");
      R(5, -3, 2, 1, "#b3a8d8");
      R(-1, -2, 1, 2, "#b3a8d8");
      break;
    case "scooter":
      scooter(R, 1, 0, RIDERS[((s.n ?? 0) + 1) % 3]);
      break;
    case "angkot":
      angkot(R, 0, false, true);
      break;
    case "junk":
      if (s.n === 2) scooter(R, 0, 0, RIDERS[0]);
      else sedan(R, 0, 0, true);
      break;
    case "wave":
      for (let i = 0; i < 7; i++) R(-9 + i, -2 - i * 2, 15 - i * 2, 2, i % 3 ? "#a07a50" : "#c9a273");
      R(-1, -16, 6, 3, "#f3e6ca");
      R(4, -14, 4, 4, "#f3e6ca");
      R(-11, -2, 5, 2, "#f3e6ca");
      break;
    case "sandal":
      if (beat) sandal(R, -5, -5);
      else R(-2, -9, 3, 10, "#3f8ee0"), R(1, -8, 1, 8, "#24569a"), R(-4, -5, 2, 1, "#fff4e6");
      break;
    case "spark":
      for (const [x, y, w] of beat ? [[-1, -12, 3], [1, -9, 3], [-2, -6, 4], [0, -3, 3]] : [[1, -12, 3], [-2, -9, 4], [1, -6, 3], [-2, -3, 3]]) R(x, y, w, 3, "#fff2b8");
      R(-4, -2, 9, 2, "#ffd166");
      break;
    case "ring":
      for (let i = 0; i < 3; i++) R(-6 + i * 4, -4 - i * 3, 3, 4 + i * 3, ["#c9952f", "#ffd166", "#fff2b8"][i]);
      break;
    case "mail":
      R(-5, -6, 10, 6, beat ? "#fff4e6" : "#efe2d2");
      for (let i = 0; i < 3; i++) R(-4 + i, -5 + i, 1, 1, "#b9a894"), R(3 - i, -5 + i, 1, 1, "#b9a894");
      R(-1, -3, 2, 2, "#e0483e");
  }
}
