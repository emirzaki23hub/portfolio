/**
 * Tanding's pixel art (fight.ts), drawn rect by rect on its 320 × 180 canvas: the
 * stage at dusk, Emir in his real outfit (navy polo cap, grey-blue jacket,
 * raw selvedge jeans with the cuffs rolled, black shoes with a white N), and the
 * four bosses. All original; nothing here is from another game.
 */

export type Pose =
  | "idle" | "walk" | "air" | "block" | "punch" | "kick" | "fix" | "hurt" | "ko" | "win"
  | "windup" | "smash" | "slam" | "throw" | "shove" | "dash" | "away" | "call" | "wave";

export interface View {
  x: number;
  /** the feet */
  y: number;
  f: 1 | -1;
  pose: Pose;
  /** seconds in this pose, and since the fight began */
  t: number;
  time: number;
  /** Jank 25 after the fix: smooth at last */
  fixed?: boolean;
}

type Ctx = CanvasRenderingContext2D;

/** A pen for one sprite: x forward from its middle, y up from its feet, mirrored when it faces left. */
function pen(c: Ctx, v: { x: number; y: number; f: 1 | -1 }) {
  const ox = Math.round(v.x);
  const oy = Math.round(v.y);
  return (lx: number, ly: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(v.f > 0 ? ox + lx : ox - lx - w, oy + ly, w, h);
  };
}

/* ---------------------------------------------------------- a 3 × 5 font */

const GLYPHS: Record<string, number[]> = {
  T: [7, 2, 2, 2, 2], A: [2, 5, 7, 5, 5], N: [9, 13, 11, 9, 9], D: [6, 5, 5, 5, 6], I: [7, 2, 2, 2, 7], G: [3, 4, 5, 5, 3],
  "2": [6, 1, 2, 4, 7], "5": [7, 4, 6, 1, 6], "<": [1, 2, 4, 2, 1], "?": [6, 1, 2, 0, 2], "!": [2, 2, 2, 0, 2],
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

export const FLOOR = 152;

/** The stage of the ride's Tanding stop (Panggung.astro), up close: its steel frame and back
 * cloth, the banner, a light in each boss's colour, the crowd in front. Drawn once. */
export function drawBackdrop(c: Ctx) {
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  // the city at dusk, past the frame on both sides
  ["#2b1c4a", "#3c275c", "#5a3266", "#7d3a66", "#a44a63", "#c85c5e", "#e5795e", "#f59a62"].forEach((col, i) => r(0, i * 18, 320, 18, col));
  for (const [x, h] of [[0, 58], [9, 74], [302, 66], [312, 48]]) {
    r(x, 139 - h, 10, h, "#4a2a55");
    for (let y = 144 - h; y < 136; y += 6) if ((x + y) % 4) r(x + 3, y, 2, 3, "#ffc777");
  }
  // the back cloth, in folds
  r(22, 12, 276, 128, "#2f1d40");
  for (let x = 28; x < 296; x += 14) {
    r(x, 12, 3, 128, "#38234c");
    r(x + 3, 12, 2, 128, "#281737");
  }
  // the frame: two pipes and their lacing, up both sides and along the top
  const steel = "#a7adbd", shade = "#6d7088";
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
  // a light for each boss: a lamp under the frame, its cone, its pool on the boards
  const lamps: [number, number, string, string][] = [
    [54, 86, "#e8b65a", "232, 182, 90"],
    [98, 132, "#86dcc4", "134, 220, 196"],
    [222, 188, "#5ee7df", "94, 231, 223"],
    [266, 234, "#b9a6ff", "185, 166, 255"],
  ];
  for (const [from, to, color, rgb] of lamps) {
    r(from - 1, 15, 2, 3, "#1a1020");
    r(from - 5, 18, 10, 6, "#4a3358");
    r(from - 5, 24, 10, 2, color);
    c.fillStyle = `rgba(${rgb}, 0.06)`;
    for (let y = 26; y < FLOOR; y++) {
      const t = (y - 26) / (FLOOR - 26);
      const w = 10 + 2 * Math.round(26 * t);
      c.fillRect(Math.round(from + (to - from) * t) - w / 2, y, w, 1);
    }
    c.fillStyle = `rgba(${rgb}, 0.13)`;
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

/* ------------------------------------------------------------- Emir */

const E = {
  skin: "#c98d64", skinD: "#a8714f", hair: "#1b1418",
  cap: "#1d2b52", capD: "#121b38",
  jacket: "#6d84a3", jacketD: "#53698a", jacketL: "#8aa0bd",
  jeans: "#1f2d58", jeansD: "#17214a", cuff: "#3a4c82", selv: "#e8e0d0", red: "#c0392b",
  shoe: "#141016", sole: "#3a3340", n: "#f4efe6",
};

export function drawEmir(c: Ctx, v: View) {
  const R = pen(c, v);
  const { pose } = v;
  if (pose === "ko") {
    // flat on the floor, the cap beside him
    R(-22, -5, 6, 5, E.skin);
    R(-23, -6, 3, 6, E.hair);
    R(-16, -6, 15, 6, E.jacket);
    R(-1, -5, 16, 5, E.jeans);
    R(13, -5, 2, 5, E.cuff);
    R(15, -6, 4, 6, E.shoe);
    R(-34, -3, 8, 3, E.cap);
    R(-27, -2, 3, 1, E.capD);
    return;
  }
  const bob = pose === "idle" && Math.floor(v.time * 2) % 2 ? 1 : 0;
  const lean = pose === "hurt" ? -2 : pose === "kick" ? -2 : 0;
  const crouch = pose === "block" ? 1 : 0;
  const top = bob + crouch;
  const shoe = (lx: number, ly: number) => {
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
    R(14, -17, 2, 4, E.selv);
    R(16, -19, 4, 7, E.shoe); // the sole forward
    R(19, -19, 1, 7, E.sole);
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

  // the head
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
  if (pose === "win") {
    R(-4 + hx, H - 2, 8, 3, E.hair); // cap off: his hair
  } else {
    R(-4 + hx, H - 3, 9, 4, E.cap); // the navy polo cap
    R(-3 + hx, H - 3, 7, 1, "#2a3c6e");
    R(5 + hx, H, 5, 1, E.capD); // its brim
  }

  // the front arm
  const S = T + 2; // shoulder
  switch (pose) {
    case "punch":
      R(3 + lean, S, 13, 3, E.jacket);
      R(16 + lean, S - 1, 4, 4, E.skin);
      break;
    case "fix":
      R(3, S, 11, 3, E.jacket);
      R(3, S + 4, 11, 3, E.jacketD);
      R(14, S - 1, 3, 9, E.skin);
      break;
    case "block":
      R(4, S - 9, 3, 11, E.jacket);
      R(6, S - 7, 3, 10, E.jacketL);
      R(5, S - 11, 4, 3, E.skin);
      break;
    case "win":
      R(3, S - 18, 3, 19, E.jacket);
      R(2, S - 21, 5, 3, E.skin);
      R(0, S - 25, 9, 4, E.cap); // tipping his cap
      R(7, S - 22, 4, 1, E.capD);
      break;
    case "hurt":
      R(4, S, 5, 3, E.jacket);
      R(8, S - 2, 3, 3, E.skin);
      break;
    case "air":
      R(3, S - 4, 3, 7, E.jacket);
      R(3, S - 7, 3, 3, E.skin);
      break;
    default: {
      // guard up: fists at the chin
      const sway = pose === "walk" ? Math.round(Math.sin(v.time * 14)) : 0;
      R(3 + lean, S, 3, 6, E.jacket);
      R(5 + lean, S + sway, 5, 3, E.jacket);
      R(9 + lean, S - 2 + sway, 3, 3, E.skin);
      R(1 + lean, S - 3, 3, 3, E.skin);
    }
  }
}

/* ------------------------------------------------------------ bosses */

/** Megapixel: a giant framed photo on spindly legs, from a site heavy with photography. */
function drawMegapixel(c: Ctx, v: View) {
  const R = pen(c, v);
  const ko = v.pose === "ko";
  if (ko) {
    R(-20, -10, 40, 10, "#d4a94e");
    R(-18, -8, 36, 6, "#ff9a6a");
    R(-12, -16, 2, 6, "#2a1a2a");
    R(8, -16, 2, 6, "#2a1a2a");
    return;
  }
  const lean = v.pose === "shove" ? 3 : v.pose === "hurt" ? -3 : 0;
  const lift = v.pose === "walk" ? Math.round(Math.abs(Math.sin(v.time * 9))) : 0;
  // legs and feet
  R(-8, -18, 2, 18 - lift, "#2a1a2a");
  R(6, -18, 2, 18, "#2a1a2a");
  R(-10, -2 - lift, 5, 2, "#2a1a2a");
  R(5, -2, 5, 2, "#2a1a2a");
  const F = -52;
  // the frame and its photo: a sunset over the hills
  R(-17 + lean, F, 34, 34, "#d4a94e");
  R(-16 + lean, F + 1, 32, 1, "#f0cf7a");
  R(-15 + lean, F + 2, 30, 30, "#8c6a2c");
  const sky = ["#ffcf8a", "#ffb47a", "#ff9a6a", "#f07a6a", "#e0607a"];
  sky.forEach((col, i) => R(-13 + lean, F + 4 + i * 4, 26, 4, col));
  R(3 + lean, F + 9, 5, 5, "#fff2c4");
  R(-13 + lean, F + 20, 10, 4, "#6a3a6a");
  R(-6 + lean, F + 17, 8, 7, "#5a3060");
  R(2 + lean, F + 21, 11, 3, "#6a3a6a");
  R(-13 + lean, F + 24, 26, 4, "#3a2a4a");
  // its eyes, in the sky of its photo
  if (v.pose === "hurt") {
    R(-9 + lean, F + 8, 4, 1, "#2a1a2a");
    R(-1 + lean, F + 8, 4, 1, "#2a1a2a");
  } else {
    R(-9 + lean, F + 6, 4, 4, "#fff");
    R(-1 + lean, F + 6, 4, 4, "#fff");
    R(-7 + lean, F + 7, 2, 2, "#2a1a2a"); // looking ahead
    R(1 + lean, F + 7, 2, 2, "#2a1a2a");
  }
  // a file size tag on a string
  R(-17 + lean, F + 30, 1, 5, "#e8e0d0");
  R(-21 + lean, F + 35, 7, 4, "#e8e0d0");
  // arms
  if (v.pose === "windup" || v.pose === "throw") {
    R(16 + lean, F - 4, 2, 12, "#2a1a2a");
    R(14 + lean, F - 8, 9, 7, "#d4a94e"); // a photo, ready to throw
    R(15 + lean, F - 7, 7, 5, "#ff9a6a");
  } else {
    R(17 + lean, F + 14, 5, 2, "#2a1a2a");
    R(21 + lean, F + 13, 3, 3, "#fff");
  }
  R(-22 + lean, F + 14, 5, 2, "#2a1a2a");
  R(-24 + lean, F + 13, 3, 3, "#fff");
}

/** The Surge: a mound of visitors, all arriving at once. */
const CROWD = (() => {
  const out: { x: number; y: number; c: string; s: string }[] = [];
  const cols = ["#ff8a5c", "#86dcc4", "#ffd166", "#b9a6ff", "#e8e0d0", "#5ea8ff", "#ff5aa0"];
  const skins = ["#c98d64", "#a8714f", "#e0b08a", "#8a5a3a"];
  let i = 0;
  for (let row = 0; row < 6; row++) {
    const half = [18, 17, 15, 13, 10, 6][row];
    for (let x = -half; x <= half - 3; x += 4) out.push({ x, y: -7 - row * 5, c: cols[i % cols.length], s: skins[(i * 3) % skins.length] }), i++;
  }
  return out;
})();
function drawSurge(c: Ctx, v: View) {
  const R = pen(c, v);
  if (v.pose === "ko") {
    // they all sit down
    CROWD.slice(0, 16).forEach((p, i) => {
      R(-30 + i * 4, -4, 3, 4, p.c);
      R(-30 + i * 4, -6, 3, 2, p.s);
    });
    return;
  }
  const squash = v.pose === "windup" || v.pose === "call" ? 2 : 0;
  const tick = Math.floor(v.time * 5);
  CROWD.forEach((p, i) => {
    const jig = (i * 7 + tick) % 3 === 0 ? -1 : 0;
    const spread = v.pose === "hurt" ? ((i % 3) - 1) * 2 : 0;
    const x = Math.round(p.x * (1 + squash * 0.06)) + spread;
    const y = p.y + jig + squash;
    R(x, y + 2, 3, 5, p.c);
    R(x, y, 3, 2, p.s);
  });
  // its eyes, on top
  const E2 = -40 + squash;
  R(-7, E2, 5, 5, "#fff");
  R(2, E2, 5, 5, "#fff");
  const look = v.pose === "dash" ? 2 : 1;
  R(-6 + look, E2 + 1, 2, 3, "#1b1418");
  R(3 + look, E2 + 1, 2, 3, "#1b1418");
  if (v.pose === "dash") {
    R(-24, -6, 4, 1, "#e8e0d0");
    R(-28, -12, 5, 1, "#e8e0d0");
    R(-25, -18, 4, 1, "#e8e0d0");
  }
}

/** A visitor the Surge sends running. */
export function drawVisitor(c: Ctx, x: number, y: number, f: 1 | -1, time: number, color: string) {
  const R = pen(c, { x, y, f });
  const step = Math.floor(time * 12) % 2;
  R(-1, -9, 3, 3, "#c98d64");
  R(-1, -6, 3, 4, color);
  R(-1 + step, -2, 1, 2, "#1b1418");
  R(1 - step, -2, 1, 2, "#1b1418");
}

/** Jank 25: a figure that drops frames. Until the fix, it is drawn torn, slice by slice. */
function drawJank(c: Ctx, v: View) {
  if (v.pose === "away") return;
  const body = (dx: number, color: string, eye: string) => {
    const R = pen(c, { x: v.x + dx, y: v.y, f: v.f });
    if (v.pose === "ko") {
      for (let i = 0; i < 9; i++) R(-14 + i * 3, -3 - (i % 3), 3, 3, i % 2 ? color : "#1a2a3a");
      return;
    }
    const reach = v.pose === "smash" ? 10 : 0;
    R(-5, -14, 4, 14, "#1a2a3a");
    R(1, -14, 4, 14, "#1a2a3a");
    R(-7, -34, 14, 21, "#1a2a3a");
    R(-7, -34, 14, 1, color);
    R(-7, -34, 1, 21, color);
    R(6, -34, 1, 21, color);
    R(-6, -45, 12, 11, "#1a2a3a");
    R(-6, -45, 12, 1, color);
    R(-3, -41, 2, 2, eye);
    R(2, -41, 2, 2, eye);
    R(6, -30, 4 + reach, 3, color);
    R(-10, -30, 4, 3, color);
  };
  const glitch = !v.fixed;
  if (glitch) {
    // a ghost a step behind, in the other colour
    c.globalAlpha = 0.5;
    body(-v.f * 3, "#ff5aa0", "#ff5aa0");
    c.globalAlpha = 1;
  }
  if (!glitch || v.pose === "ko") {
    body(0, "#5ee7df", "#fff");
  } else {
    // torn: slices of the figure, each a little off (changes three times a second)
    const tick = Math.floor(v.time * 3);
    for (let s = 0; s < 6; s++) {
      const off = ((s * 5 + tick * 3) % 5) - 2;
      c.save();
      c.beginPath();
      c.rect(0, Math.round(v.y) - 46 + s * 8, 320, 8);
      c.clip();
      body(off, "#5ee7df", "#fff");
      c.restore();
    }
  }
  if (v.pose !== "ko") pixText(c, "25", Math.round(v.x) - 3, Math.round(v.y) - 27, "#ff5aa0");
}

/** Legacy PHP: a golem of old bricks, with an open tag on its chest. */
function drawPhp(c: Ctx, v: View) {
  const R = pen(c, v);
  const brick = "#6b6385";
  const mortar = "#4a4560";
  if (v.pose === "ko") {
    // a heap of bricks
    for (let i = 0; i < 10; i++) R(-26 + i * 5, -6 - (i % 3) * 3, 6, 4, i % 2 ? brick : "#5a5275");
    R(-6, -14, 12, 8, "#4a4560");
    R(-3, -11, 3, 2, "#7a3a3a");
    return;
  }
  const bricks = (x: number, y: number, w: number, h: number) => {
    R(x, y, w, h, brick);
    for (let row = 0; row * 5 < h; row++) {
      R(x, y + row * 5, w, 1, mortar);
      for (let col = (row % 2) * 4; col < w; col += 8) R(x + col, y + row * 5, 1, 5, mortar);
    }
  };
  const lean = v.pose === "hurt" ? -2 : v.pose === "smash" ? 3 : 0;
  const lift = v.pose === "walk" ? Math.round(Math.abs(Math.sin(v.time * 6)) * 2) : 0;
  bricks(-14, -14, 10, 14 - lift);
  bricks(4, -14, 10, 14);
  R(-15, -2 - lift, 12, 2, "#3a3550");
  R(3, -2, 12, 2, "#3a3550");
  // the back arm
  if (v.pose !== "slam" && v.pose !== "windup") bricks(-25 + lean, -40, 8, 20);
  // the body
  bricks(-17 + lean, -42, 34, 28);
  R(-9 + lean, -37, 18, 10, "#3a3550");
  pixText(c, "<?", Math.round(v.x) + (v.f > 0 ? -6 : -1) + v.f * lean, Math.round(v.y) - 35, "#ffb45e");
  // the head
  R(-8 + lean, -54, 16, 12, "#5a5275");
  R(-8 + lean, -54, 16, 1, "#8a82a5");
  R(-5 + lean, -49, 10, 1, "#2a2540");
  const eyes = v.pose === "hurt" ? "#a04040" : "#ff5a4a";
  R(-4 + lean, -48, 3, 2, eyes);
  R(2 + lean, -48, 3, 2, eyes);
  // the front arm and its fist
  switch (v.pose) {
    case "windup":
      bricks(14, -66, 8, 22);
      R(12, -74, 11, 9, "#5a5275");
      bricks(-26, -66, 8, 22);
      R(-28, -74, 11, 9, "#5a5275");
      break;
    case "slam":
      bricks(17, -30, 8, 20);
      R(16, -10, 12, 10, "#5a5275");
      bricks(-25, -30, 8, 20);
      R(-28, -10, 12, 10, "#5a5275");
      break;
    case "smash":
      bricks(17 + lean, -38, 22, 8);
      R(38 + lean, -40, 10, 11, "#5a5275");
      break;
    default:
      bricks(17 + lean, -40, 8, 20);
      R(16 + lean, -21, 10, 9, "#5a5275");
  }
}

export function drawBoss(c: Ctx, id: string, v: View) {
  if (id === "megapixel") drawMegapixel(c, v);
  else if (id === "surge") drawSurge(c, v);
  else if (id === "jank") drawJank(c, v);
  else drawPhp(c, v);
}
