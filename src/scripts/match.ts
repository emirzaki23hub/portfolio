/**
 * The rules of Tanding: one level's fight on a stage 320 px wide, in fixed steps of
 * 1/60 s. Emir, with what he has won in the levels before (his gear), against one of the
 * five of src/lib/levels.ts, each with habits of its own. Nothing here draws or knows the
 * page (that is fight.ts, with the art in fightArt.ts), so a level can also be played by a
 * bot, a thousand times over, to see how hard it is.
 */
import type { GearId, LevelId } from "../lib/levels";

export const W = 320;
/** where feet stand, px from the top of the picture */
export const FLOOR = 152;
export const STEP = 1 / 60;
const ROUND_S = 60;
const GRAVITY = 760;
const BUFFER = 0.14; // s a press is remembered, so a move asked for a moment early still comes out
const DIM_S = 0.7; // Gelap: the lights go out this long after the start

export type Pose =
  | "idle" | "walk" | "air" | "block" | "punch" | "kick" | "horn" | "hurt" | "ko" | "win"
  | "windup" | "strike" | "slam" | "throw" | "shove" | "dive" | "low" | "away" | "call" | "snooze";

type St = "idle" | "walk" | "air" | "block" | "atk" | "hurt" | "ko" | "win" | "away" | "dive" | "low" | "snooze";

interface Move {
  pose: Pose;
  /** seconds: the wind-up ends, the hit ends, the move ends */
  start: number;
  act: number;
  end: number;
  reach: number;
  dmg: number;
  /** what it can hit: heights above the attacker's feet */
  hy: [number, number];
  kb: number;
  /** set going once, when the wind-up ends (something thrown, a dive) */
  fire?: () => void;
  /** hits do not stop it while it winds up */
  armor?: boolean;
  /** it hits on both sides */
  wide?: boolean;
  wind?: Pose;
  /** a "!" over its head while it winds up: get ready */
  tell?: boolean;
}

export interface Fighter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  hp: number;
  max: number;
  st: St;
  t: number;
  bw: number;
  bh: number;
  mv: Move | null;
  landed: boolean;
  fired: boolean;
  inv: number;
  stun: number;
  meter: number;
  cd: number;
  sp: number;
  combo: number;
  comboT: number;
}

export interface Shot {
  kind: "little" | "scooter" | "angkot" | "wave" | "sandal" | "spark" | "ring" | "mail" | "horn" | "junk";
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  dmg: number;
  t: number;
  life: number;
  kb?: number;
  stun?: number;
  /** flies in an arc */
  arc?: boolean;
  /** a fist gets rid of it */
  soft?: boolean;
  /** Emir's, or nobody's: it does him no harm */
  mine?: boolean;
  /** which of its kind, for its colour */
  n?: number;
  dead?: boolean;
}

export interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  color: string;
  s: number;
}

export interface Hooks {
  /** a word across the picture */
  call: (text: string, ms?: number) => void;
  /** what a screen reader hears */
  say: (text: string) => void;
  end: (won: boolean) => void;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** poise: so many hits in a row, and it shrugs the rest off and answers */
const FOES: Record<LevelId, { hp: number; bw: number; bh: number; speed: number; poise: number }> = {
  nyamuk: { hp: 60, bw: 22, bh: 16, speed: 66, poise: 4 },
  macet: { hp: 110, bw: 40, bh: 52, speed: 27, poise: 3 },
  banjir: { hp: 145, bw: 34, bh: 44, speed: 44, poise: 3 },
  gelap: { hp: 125, bw: 20, bh: 54, speed: 46, poise: 3 },
  senin: { hp: 125, bw: 36, bh: 54, speed: 36, poise: 2 },
};
/** how much of Monday gets up again */
const SNOOZE = 0.45;

const fighter = (x: number, face: 1 | -1, hp: number, bw: number, bh: number): Fighter => ({
  x, y: FLOOR, vx: 0, vy: 0, face, hp, max: hp, st: "idle", t: 0, bw, bh, mv: null, landed: false, fired: false, inv: 0, stun: 0, meter: 0, cd: 1.2, sp: 4, combo: 0, comboT: 0,
});

export interface MatchOptions {
  level: LevelId;
  /** its name, for what is said */
  name: string;
  gear: ReadonlySet<GearId>;
  hooks: Hooks;
  /** nothing shakes */
  still?: boolean;
}

export function createMatch({ level: id, name, gear, hooks, still = false }: MatchOptions) {
  const foe = FOES[id];
  const p = fighter(90, 1, gear.has("kopi") ? 130 : 100, 12, 44);
  const b = fighter(230, -1, foe.hp, foe.bw, foe.bh);
  if (gear.has("kopi")) p.meter = 100;
  const flies = id === "nyamuk";
  if (flies) b.y = FLOOR - 54;
  /** knee-deep in it, unless he has his boots on */
  const wet = id === "banjir" && !gear.has("bot");
  const shots: Shot[] = [];
  const bits: Bit[] = [];
  const total = id === "senin" ? 80 : ROUND_S;
  let time = total;
  let clock = 0;
  let over = 0; // when someone went down
  let won = false;
  let told = false; // the page knows who won
  let shake = 0;
  let freeze = 0; // a moment's stop as a hit lands
  let dark = 0; // Gelap: 0 light, 1 dark
  let snoozed = false; // Monday has been down once
  let awake = false; // and is up again
  let stack = 3; // Macet: how many of it are left
  let turn = 0; // which of its moves comes next
  let low = 0; // Nyamuk: s it hangs low
  let side: 1 | -1 = 1; // and on which side of him it waits
  const saidHalf = { p: false, b: false };
  let saidHorn = false;

  /* ---------- effects ---------- */
  const burst = (x: number, y: number, colors: string[], n = 6, speed = 70) => {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      bits.push({ x, y, vx: Math.cos(a) * rnd(speed * 0.4, speed), vy: Math.sin(a) * rnd(speed * 0.4, speed) - 30, t: 0, life: rnd(0.2, 0.38), color: colors[i % colors.length], s: i % 3 ? 1 : 2 });
    }
  };
  const jolt = (s: number) => {
    if (!still) shake = s;
  };

  /* ---------- his moves ---------- */
  const horn = () => {
    shots.push({ kind: "horn", x: p.x + p.face * 14, y: p.y - 66, vx: 0, vy: 0, w: W, h: 62, mine: true, dmg: 24, t: 0, life: 0.42 });
    hooks.call("TIN TIIIN!", 1300);
  };
  const PUNCH: Move = gear.has("raket")
    ? { pose: "punch", start: 0.06, act: 0.16, end: 0.29, reach: 23, dmg: 5, hy: [18, 42], kb: 70 }
    : { pose: "punch", start: 0.06, act: 0.15, end: 0.27, reach: 12, dmg: 5, hy: [22, 36], kb: 70 };
  const KICK: Move = { pose: "kick", start: 0.12, act: 0.22, end: 0.42, reach: 16, dmg: gear.has("bot") ? 11 : 8, hy: [6, 22], kb: 120 };
  const HORN: Move = { pose: "horn", start: 0.32, act: 0.7, end: 0.86, reach: 0, dmg: 0, hy: [0, 0], kb: 0, fire: horn, armor: true };

  /* ---------- theirs ---------- */
  const shoot = (s: Omit<Shot, "t" | "vy"> & { vy?: number }) => shots.push({ vy: 0, t: 0, ...s });
  const none = { reach: 0, dmg: 0, hy: [0, 0] as [number, number], kb: 0 };
  const FOE = {
    // Nyamuk
    dive: { pose: "windup", wind: "windup", start: 0.52, act: 0.53, end: 0.54, ...none, tell: true, fire: () => {
      const [dx, dy] = [p.x - b.x, p.y - 26 - (b.y - b.bh / 2)];
      const d = Math.hypot(dx, dy) || 1;
      set(b, "dive");
      b.landed = false;
      [b.vx, b.vy] = [(dx / d) * 205, (dy / d) * 205];
    } },
    call: { pose: "call", start: 0.5, act: 0.52, end: 0.9, ...none, fire: () => {
      for (const i of [0, 1]) shoot({ kind: "little", x: b.x - b.face * i * 14, y: FLOOR - 38 + i * 9, vx: b.face * (64 + i * 16), w: 7, h: 6, dmg: 3, life: 5, soft: true, n: i });
    } },
    // Macet
    bump: { pose: "shove", wind: "windup", start: 0.42, act: 0.52, end: 0.95, reach: 17, dmg: 11, hy: [2, 50], kb: 170, armor: true, tell: true },
    angkot: { pose: "call", start: 0.5, act: 0.52, end: 1, ...none, tell: true, fire: () => shoot({ kind: "angkot", x: b.x + b.face * 14, y: FLOOR - 16, vx: b.face * 142, w: 28, h: 16, dmg: 10, life: 4, kb: 160 }) },
    scooters: { pose: "call", start: 0.42, act: 0.44, end: 0.95, ...none, fire: () => {
      for (const i of [0, 1]) shoot({ kind: "scooter", x: b.x - b.face * i * 22, y: FLOOR - 13, vx: b.face * (92 + i * 10), w: 12, h: 13, dmg: 6, life: 5, soft: true, n: i });
    } },
    // Banjir
    splash: { pose: "shove", start: 0.3, act: 0.4, end: 0.78, reach: 13, dmg: 7, hy: [2, 40], kb: 140 },
    wave: { pose: "throw", wind: "windup", start: 0.42, act: 0.44, end: 0.9, ...none, fire: () => shoot({ kind: "wave", x: b.x + b.face * 16, y: FLOOR - 14, vx: b.face * 100, w: 12, h: 14, dmg: wet ? 10 : 7, life: 4, kb: wet ? 170 : 60 }) },
    sandal: { pose: "throw", wind: "windup", start: 0.4, act: 0.42, end: 0.85, ...none, fire: () => shoot({ kind: "sandal", x: b.x + b.face * 12, y: b.y - 46, vx: b.face * clamp(gap() * 1.05, 70, 170), vy: rnd(-130, -100), w: 10, h: 5, dmg: 6, life: 4, arc: true, soft: true }) },
    geyser: { pose: "slam", start: 0.02, act: 0.2, end: 0.75, reach: 11, dmg: 13, hy: [0, 60], kb: 120, wide: true },
    // Gelap
    whip: { pose: "strike", wind: "windup", start: 0.4, act: 0.52, end: 0.86, reach: 28, dmg: 11, hy: [10, 44], kb: 120, tell: true },
    behind: { pose: "strike", wind: "windup", start: 0.34, act: 0.46, end: 0.8, reach: 24, dmg: 11, hy: [10, 44], kb: 120, tell: true },
    spark: { pose: "throw", wind: "windup", start: 0.42, act: 0.44, end: 0.86, ...none, fire: () => shoot({ kind: "spark", x: b.x + b.face * 10, y: FLOOR - 11, vx: b.face * 118, w: 9, h: 11, dmg: 7, life: 4, stun: 0.45 }) },
    // Senin
    hammer: { pose: "strike", wind: "windup", start: 0.5, act: 0.62, end: 1.05, reach: 22, dmg: 14, hy: [10, 50], kb: 170, armor: true, tell: true },
    mail: { pose: "throw", wind: "windup", start: 0.42, act: 0.44, end: 0.9, ...none, fire: () => {
      for (const i of [0, 1, 2]) shoot({ kind: "mail", x: b.x + b.face * 18, y: b.y - 50, vx: b.face * clamp(gap() * (0.7 + i * 0.3), 60, 220), vy: -120 + i * 12, w: 9, h: 6, dmg: 6, life: 4, arc: true, soft: true, n: i });
    } },
    ring: { pose: "slam", wind: "windup", start: 0.62, act: 0.66, end: 1.2, ...none, armor: true, tell: true, fire: () => rings() },
  } satisfies Record<string, Move>;
  const rings = () => {
    for (const dir of [-1, 1]) shoot({ kind: "ring", x: b.x + dir * 20, y: FLOOR - 9, vx: dir * 132, w: 10, h: 9, dmg: 10, life: 3, kb: 130 });
    jolt(0.18);
  };

  const startMove = (f: Fighter, m: Move) => {
    f.st = "atk";
    f.t = 0;
    f.mv = m;
    f.landed = false;
    f.fired = false;
    if (f.y >= FLOOR) f.vx = 0;
  };
  function set(f: Fighter, st: St) {
    if (f.st === st) return;
    f.st = st;
    f.t = 0;
  }

  /* ---------- hits ---------- */
  function gap() {
    return Math.abs(b.x - p.x) - (b.bw + p.bw) / 2;
  }
  /** out of reach for now: under water, somewhere in the dark, snoozing */
  const gone = () => b.st === "away" || b.st === "snooze";
  const hurt = (d: Fighter, dmg: number, kb: number, fromX: number, stun = 0) => {
    if (d.st === "ko" || d.inv > 0 || (d === b && gone())) return false;
    const toward = Math.sign(fromX - d.x) || -d.face; // where the hit comes from
    const isP = d === p;
    // (in the dark it is enough to cover up: nobody can tell where it comes from)
    if (isP && d.st === "block" && (d.face === toward || id === "gelap")) {
      d.hp -= Math.max(1, Math.round(dmg * 0.2));
      d.vx = -toward * 60;
      d.meter = Math.min(100, d.meter + 4);
      d.inv = 0.12;
      burst(d.x + toward * 7, d.y - 30, ["#86dcc4", "#e8f6ff"], 4, 50);
    } else {
      d.hp -= dmg;
      const armored = !isP && d.st === "atk" && d.mv?.armor && d.t < d.mv.start;
      if (!armored) {
        d.st = "hurt";
        d.t = 0;
        d.mv = null;
        d.vx = -toward * kb;
        if (stun) d.stun = stun;
      }
      d.inv = isP ? 0.45 : 0.08;
      if (isP) p.meter = Math.min(100, p.meter + 6);
      burst(d.x + toward * (d.bw / 2), d.y - d.bh * 0.6, ["#fff4e6", "#ffb45e", "#ff8a5c"], dmg >= 8 ? 9 : 6, dmg >= 8 ? 95 : 70);
      freeze = dmg >= 8 ? 0.06 : 0.03;
      if (dmg >= 9) jolt(0.16);
      if (!isP) {
        p.meter = Math.min(100, p.meter + 9);
        // a long string of hits: it shrugs the rest off and pushes back
        d.combo = d.comboT > 0 ? d.combo + 1 : 1;
        d.comboT = 0.9;
        if (d.combo >= foe.poise) {
          d.combo = 0;
          d.inv = 0.7;
          d.cd = Math.min(d.cd, 0.1);
          low = 0;
          if (!flies && gap() < 30) {
            p.vx = Math.sign(p.x - d.x) * 190;
            if (p.y >= FLOOR && p.st !== "ko") set(p, "hurt");
          }
        }
      }
    }
    if (d.hp <= 0) down(d, toward);
    return true;
  };
  const down = (d: Fighter, toward: number) => {
    d.hp = 0;
    d.mv = null;
    d.t = 0;
    if (d === b && id === "senin" && !snoozed) {
      // Monday is not beaten the first time
      snoozed = true;
      d.st = "snooze";
      d.vx = 0;
      hooks.call("Snooze…", 1500);
      hooks.say("Monday hits snooze.");
      return;
    }
    d.st = "ko";
    d.vx = -toward * 90;
    freeze = 0.12;
  };

  /** does f's move reach d now? */
  const reaches = (f: Fighter, m: Move, d: Fighter) => {
    const front = f.x + (f.face * f.bw) / 2;
    const [x0, x1] = m.wide ? [f.x - f.bw / 2 - m.reach, f.x + f.bw / 2 + m.reach] : [Math.min(front, front + f.face * m.reach), Math.max(front, front + f.face * m.reach)];
    if (x1 < d.x - d.bw / 2 || x0 > d.x + d.bw / 2) return false;
    return f.y - m.hy[0] >= d.y - d.bh && f.y - m.hy[1] <= d.y;
  };

  /* ---------- the player ---------- */
  const held = new Set<string>();
  const pressedAt = new Map<string, number>();
  const press = (a: string) => {
    const at = pressedAt.get(a);
    if (at === undefined || clock - at > BUFFER) return false;
    pressedAt.delete(a);
    return true;
  };
  const control = (dt: number) => {
    if (p.st === "ko" || p.st === "win") return;
    if (p.stun > 0 && p.st !== "hurt") {
      p.stun -= dt;
      p.vx = 0;
      return;
    }
    if (p.st === "hurt") {
      if (p.t > 0.3) set(p, p.y < FLOOR ? "air" : "idle");
      return;
    }
    if (p.st === "atk") return;
    const dir = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    if (p.y < FLOOR) {
      // in the air: a kick on the way
      if (press("kick") || press("punch")) startMove(p, KICK);
      return;
    }
    // in the dark he faces where he goes, and not whoever is there
    if (id === "gelap" && dir) p.face = dir as 1 | -1;
    if (press("horn") && p.meter >= 100) {
      p.meter = 0;
      return startMove(p, HORN);
    }
    if (press("punch")) return startMove(p, PUNCH);
    if (press("kick")) return startMove(p, KICK);
    if (press("up")) {
      p.vy = wet ? -212 : -238;
      p.vx = dir * (wet ? 60 : 82);
      return set(p, "air");
    }
    if (held.has("down")) {
      p.vx = 0;
      return set(p, "block");
    }
    p.vx = dir * (wet ? 46 : 74);
    set(p, dir ? "walk" : "idle");
  };

  /* ---------- the five of them ---------- */
  const walk = (dir: number, k = 1) => {
    b.vx = dir * foe.speed * k;
    set(b, dir ? "walk" : "idle");
  };
  const act = (m: Move, cd: [number, number]) => {
    b.cd = rnd(...cd);
    startMove(b, m);
  };
  const HABITS: Record<LevelId, () => void> = {
    nyamuk() {
      // it hangs over there, out of reach, and changes sides now and then
      if (b.x < 30 || b.x > W - 30) side = b.x < 30 ? 1 : -1;
      const to = clamp(p.x + side * 66, 24, W - 24);
      b.vx = clamp((to - b.x) * 2, -foe.speed, foe.speed);
      set(b, "idle");
      if (b.sp <= 0 && b.hp < 0.7 * b.max) {
        b.sp = rnd(6, 8);
        return act(FOE.call, [0.9, 1.3]);
      }
      if (b.cd > 0) return;
      if (Math.random() < 0.35) side = -side as 1 | -1;
      act(FOE.dive, [1.3, 2]);
    },
    macet() {
      const g = gap();
      if (g < 22 && b.cd <= 0) return act(FOE.bump, [0.8, 1.2]);
      if (g > 36 && b.cd <= 0) return act(turn++ % 2 ? FOE.scooters : FOE.angkot, [1.2, 1.8]);
      walk(g > 14 ? b.face : 0, 1 + (3 - stack) * 0.35);
    },
    banjir() {
      const g = gap();
      if (b.sp <= 0) {
        b.sp = rnd(5.5, 7.5);
        burst(b.x, FLOOR - 6, ["#c9a878", "#a98558"], 9, 80);
        return set(b, "away");
      }
      if (g < 14 && b.cd <= 0) return act(FOE.splash, [0.9, 1.3]);
      if (g > 30 && b.cd <= 0) return act(turn++ % 3 === 2 ? FOE.sandal : FOE.wave, [1.4, 2.1]);
      walk(g > 64 ? b.face : g < 24 && Math.abs(b.x - W / 2) < 116 ? -b.face : 0);
    },
    gelap() {
      const g = gap();
      if (b.sp <= 0 && g > 8) {
        b.sp = rnd(3, 4.4);
        burst(b.x, b.y - 30, ["#ffe7a0", "#b9a6ff"], 5, 40);
        return set(b, "away");
      }
      if (g < 26 && b.cd <= 0) return act(FOE.whip, [0.8, 1.2]);
      if (g > 40 && b.cd <= 0) return act(FOE.spark, [1.3, 1.9]);
      walk(g > 46 ? b.face : g < 18 && Math.abs(b.x - W / 2) < 120 ? -b.face : 0);
    },
    senin() {
      const g = gap();
      const fast = awake ? 0.75 : 1;
      if (b.sp <= 0) {
        b.sp = rnd(3.8, 5.2) * fast;
        return act(FOE.ring, [0.9, 1.3]);
      }
      if (g < 24 && b.cd <= 0) return act(FOE.hammer, [0.8 * fast, 1.2 * fast]);
      if (g > 44 && b.cd <= 0) return act(FOE.mail, [1.2 * fast, 1.8 * fast]);
      walk(g > 18 ? b.face : 0, awake ? 1.4 : 1);
    },
  };
  /** what goes on while it is out of reach, or low */
  const absent = () => {
    if (b.st === "low") {
      b.vx *= 0.94;
      if (b.t > low) set(b, "idle");
    } else if (b.st === "snooze") {
      b.hp = b.max * SNOOZE * clamp((b.t - 0.8) / 0.9, 0, 1);
      if (b.t < 2) return;
      awake = true;
      b.st = "idle";
      b.sp = 3.5;
      b.cd = 0.9;
      b.inv = 0.4;
      saidHalf.b = true;
      hooks.call("Kriiing!", 1000);
      hooks.say("Monday is up again.");
      rings();
    } else if (id === "banjir") {
      // under water: it follows him, stops, and comes up there
      if (b.t < 0.95) b.x += clamp(p.x - b.x, -2.6, 2.6);
      else if (b.t > 1.55) {
        burst(b.x, FLOOR - 12, ["#c9a878", "#f0e2c4", "#a98558"], 16, 130);
        jolt(0.14);
        startMove(b, FOE.geyser);
      }
    } else if (b.t > 0.62) {
      // Gelap turns up behind him
      b.face = b.x < p.x ? 1 : -1;
      startMove(b, FOE.behind);
    } else if (b.t > 0.2 && b.t < 0.26) {
      b.x = clamp(p.x - p.face * 34, 16, W - 16); // where it will be: the "!" shows it
    }
  };
  const think = (dt: number) => {
    if (b.st === "ko" || p.st === "ko" || over) return;
    b.cd -= dt;
    b.sp -= dt;
    b.comboT -= dt;
    if (b.st === "hurt") {
      if (b.t > 0.24) {
        low = Math.max(0, low - 0.5);
        set(b, flies && low > 0 ? "low" : "idle");
      }
      return;
    }
    if (b.st === "atk" || b.st === "dive") return;
    if (b.st === "low" || gone()) return absent();
    b.face = p.x > b.x ? 1 : -1;
    HABITS[id]();
  };

  /* ---------- one step ---------- */
  const runMove = (f: Fighter, other: Fighter) => {
    const m = f.mv;
    if (f.st !== "atk" || !m) return;
    if (!f.fired && f.t >= m.start) {
      f.fired = true;
      m.fire?.();
      if (f.st !== "atk") return; // it has turned into something else (a dive)
    }
    const hitting = m.dmg > 0 && f.t >= m.start && f.t < m.act;
    if (hitting && !f.landed && reaches(f, m, other)) f.landed = hurt(other, m.dmg, m.kb, f.x);
    // a fist or a foot also gets rid of what is on its way to him
    if (hitting && f === p)
      for (const s of shots) {
        const at = f.x + f.face * (f.bw / 2 + m.reach / 2);
        if (!s.soft || s.dead || Math.abs(s.x - at) > m.reach / 2 + s.w / 2 + 2 || s.y > f.y - m.hy[0] + 9 || s.y + s.h < f.y - m.hy[1] - 6) continue;
        s.dead = true;
        p.meter = Math.min(100, p.meter + 4);
        burst(s.x, s.y + 3, ["#ffe7b8", "#fff4e6"], 5, 60);
      }
    if (f.t >= m.end) {
      f.mv = null;
      set(f, f === p && f.y < FLOOR ? "air" : "idle");
    }
  };

  const physics = (f: Fighter, dt: number) => {
    f.t += dt;
    if (f.inv > 0) f.inv -= dt;
    if (f === b && flies && f.st !== "ko") {
      if (f.st === "dive") {
        f.y += f.vy * dt;
        const hit = Math.abs(f.x - p.x) < (f.bw + p.bw) / 2 - 4 && f.y > p.y - p.bh && f.y - f.bh < p.y;
        if (hit) {
          const covered = p.st === "block";
          hurt(p, 7, 110, f.x);
          low = covered ? 1.7 : 0.9;
        }
        if (hit || f.y > FLOOR - 20 || f.t > 0.9 || f.x <= f.bw / 2 + 5 || f.x >= W - f.bw / 2 - 5) {
          if (!hit) low = 1.2;
          f.vx = hit ? -Math.sign(p.x - f.x || 1) * 70 : f.vx * 0.3;
          set(f, "low");
        }
      } else {
        // over his head, or hanging low
        const alt = f.st === "low" || f.st === "hurt" ? 22 : f.st === "atk" ? 62 : 52 + 5 * Math.sin(clock * 2.4);
        f.y += (FLOOR - alt - f.y) * (1 - Math.exp(-7 * dt));
      }
    } else if (f.y < FLOOR || f.vy < 0) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= FLOOR) {
        f.y = FLOOR;
        f.vy = 0;
        burst(f.x, FLOOR - 1, id === "banjir" ? ["#c9a878", "#f0e2c4"] : ["#5a4560", "#6a5570"], 3, 30);
        if (f.st === "air" || (f.st === "atk" && f.mv === KICK)) {
          f.mv = null;
          set(f, "idle");
        }
      }
    }
    if (f.st === "hurt" || f.st === "ko" || f.st === "block") f.vx *= Math.exp(-dt * 7);
    f.x = clamp(f.x + f.vx * dt, f.bw / 2 + 4, W - f.bw / 2 - 4);
  };

  const runShots = (dt: number) => {
    for (const s of shots) {
      s.t += dt;
      if (s.arc) s.vy += 300 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.arc && s.y + s.h >= FLOOR) {
        s.dead = true;
        burst(s.x, FLOOR - 3, ["#d9c7a6", "#fff4e6"], 3, 45);
      }
      if (s.t > s.life || s.x < -24 || s.x > W + 24) s.dead = true;
      if (s.dead) continue;
      if (s.kind === "horn") {
        // it clears what is in its way, and reaches whoever is there
        const [x0, x1] = [Math.min(s.x, s.x + p.face * s.w), Math.max(s.x, s.x + p.face * s.w)];
        for (const o of shots)
          if (!o.mine && !o.dead && o.x > x0 && o.x < x1) {
            o.dead = true;
            burst(o.x, o.y, ["#ffe7b8", "#fff"], 3, 40);
          }
        if (s.dmg && b.x + b.bw / 2 > x0 && b.x - b.bw / 2 < x1 && hurt(b, s.dmg, 160, p.x)) s.dmg = 0;
        continue;
      }
      if (s.mine) continue;
      if (Math.abs(s.x - p.x) < (s.w + p.bw) / 2 && s.y + s.h > p.y - p.bh && s.y < p.y && hurt(p, s.dmg, s.kb ?? 90, s.x - s.vx, s.stun)) s.dead = !(s.kind === "angkot"); // an angkot does not stop for that
    }
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].dead) shots.splice(i, 1);
  };

  const step = (dt: number) => {
    for (const bit of bits) {
      bit.t += dt;
      bit.vy += 240 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
    }
    for (let i = bits.length - 1; i >= 0; i--) if (bits[i].t > bits[i].life) bits.splice(i, 1);
    if (shake > 0) shake -= dt;
    clock += dt;
    if (id === "gelap") dark = clamp(dark + (over && won ? -dt * 2 : clock > DIM_S ? dt * 2 : 0), 0, 1);
    if (freeze > 0) {
      freeze -= dt;
      return;
    }
    if (!over && time > 0 && b.st !== "snooze") time = Math.max(0, time - dt);
    control(dt);
    think(dt);
    physics(p, dt);
    physics(b, dt);
    runMove(p, b);
    runMove(b, p);
    // facing each other (but not in the dark), and never through each other
    if (id !== "gelap" && p.y >= FLOOR && !gone() && (p.st === "idle" || p.st === "walk" || p.st === "block")) p.face = b.x > p.x ? 1 : -1;
    const overlap = (p.bw + b.bw) / 2 - Math.abs(b.x - p.x);
    if (overlap > 0 && !gone() && !flies && b.st !== "ko" && p.y > FLOOR - b.bh + 6) {
      const dir = b.x >= p.x ? 1 : -1;
      p.x = clamp(p.x - dir * overlap * 0.7, p.bw / 2 + 4, W - p.bw / 2 - 4);
      b.x = clamp(b.x + dir * overlap * 0.3, b.bw / 2 + 4, W - b.bw / 2 - 4);
    }
    runShots(dt);

    // Macet loses what is on top of it
    if (id === "macet" && stack > 1 && b.hp <= (b.max * (stack - 1)) / 3) {
      stack--;
      b.bh = stack === 2 ? 36 : 20;
      shoot({ kind: "junk", x: b.x, y: b.y - b.bh - 14, vx: b.face * -90, vy: -170, w: 24, h: 14, dmg: 0, life: 3, arc: true, mine: true, n: stack });
      burst(b.x, b.y - b.bh, ["#fff4e6", "#ffb45e"], 8, 90);
    }

    // what a screen reader hears: halves, and the horn ready
    if (!saidHalf.b && b.hp <= b.max / 2) (saidHalf.b = true), hooks.say(`${name} is at half health.`);
    if (!saidHalf.p && p.hp <= p.max / 2) (saidHalf.p = true), hooks.say("Emir is at half health.");
    if (!saidHorn && p.meter >= 100) (saidHorn = true), hooks.say("The horn is ready: press L.");
    if (p.meter < 100) saidHorn = false;

    // the end: a K.O., or the time runs out, and the one with more left wins
    if (!over && (p.st === "ko" || b.st === "ko" || time <= 0)) {
      over = clock;
      const out = p.st !== "ko" && b.st !== "ko";
      const theirs = id === "senin" ? (b.hp + (snoozed ? 0 : SNOOZE * b.max)) / ((1 + SNOOZE) * b.max) : b.hp / b.max;
      won = p.st !== "ko" && (b.st === "ko" || theirs <= p.hp / p.max);
      if (out) (won ? b : p).st = "ko";
      hooks.call(out ? "Time!" : won && p.hp === p.max ? "Perfect!" : "K.O.!", 1500);
    }
    if (over && clock > over + 0.6 && p.y >= FLOOR) set(won ? p : b, "win");
    if (over && !told && clock > over + (won ? 2.6 : 1.9)) {
      told = true;
      hooks.end(won);
    }
  };

  const poseOf = (f: Fighter): Pose => {
    const m = f.mv;
    if (f.st !== "atk") return f.st;
    if (!m) return "idle";
    return f.t < m.start ? (m.wind ?? (f === p && m.pose !== "horn" ? "idle" : m.pose)) : m.pose;
  };

  return {
    p,
    b,
    shots,
    bits,
    held,
    press: (a: string) => pressedAt.set(a, clock),
    step,
    poseOf,
    total,
    get time() {
      return time;
    },
    get clock() {
      return clock;
    },
    get over() {
      return over;
    },
    get won() {
      return won;
    },
    get shake() {
      return shake;
    },
    get dark() {
      return dark;
    },
    get stack() {
      return stack;
    },
    /** a "!": over whoever winds up a big one, or where it is about to turn up */
    get tell() {
      if (b.st === "atk") return !!b.mv?.tell && b.t < b.mv.start;
      return b.st === "away" && b.t > (id === "banjir" ? 0.95 : 0.26);
    },
  };
}
export type Match = ReturnType<typeof createMatch>;
