/**
 * Tanding (/tanding/): a small fighting game. Emir against bosses made of the
 * hard parts of real projects (src/lib/bosses.ts): win the round, and read how
 * it went for real. A 320 × 180 canvas scaled up crisp, fixed steps of 1/60 s,
 * keyboard and touch, pausable (Esc), no sound and nothing that flashes. Loaded
 * on that page only (app.ts).
 */
import { FLOOR, drawBackdrop, drawBoss, drawEmir, drawVisitor, pixText, type Pose, type View } from "./fightArt";
import { beat, beaten } from "./ko";

type Cleanup = () => void;
type BossId = "megapixel" | "surge" | "jank" | "php";
interface BossInfo {
  id: BossId;
  name: string;
  /** what it does and how to get past it, for the line under the picture */
  moves: string[];
  fix: string;
  koLine: string;
  from: { title: string; href: string; cta: string };
  story: string[];
}

const W = 320;
const STEP = 1 / 60;
const ROUND_S = 60;
const GRAVITY = 760;
const BUFFER = 0.14; // s a press is remembered, so a move asked for a moment early still comes out

type St = "idle" | "walk" | "air" | "block" | "atk" | "hurt" | "ko" | "win" | "away" | "dash";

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
  /** set going once, when the wind-up ends (a projectile, a dash) */
  fire?: (f: Fighter) => void;
  /** hits do not stop it while it winds up */
  armor?: boolean;
  wind?: Pose;
  /** a "!" over its head while it winds up: get ready */
  tell?: boolean;
}

interface Fighter {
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
  /** Jank 25 after the fix: drawn whole, moving smoothly */
  fixed: boolean;
  drawX: number;
}

interface Shot {
  kind: "photo" | "quake" | "wave" | "beam" | "visitor";
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  mine: boolean;
  dmg: number;
  t: number;
  life: number;
  stun?: number;
  color?: string;
  dead?: boolean;
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  color: string;
  s: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function fighter(x: number, face: 1 | -1, hp: number, bw: number, bh: number): Fighter {
  return { x, y: FLOOR, vx: 0, vy: 0, face, hp, max: hp, st: "idle", t: 0, bw, bh, mv: null, landed: false, fired: false, inv: 0, stun: 0, meter: 0, cd: 1.2, sp: 4, combo: 0, comboT: 0, fixed: false, drawX: x };
}

/* ------------------------------------------------------------ the match */

interface Hooks {
  call: (text: string, ms?: number) => void;
  say: (text: string) => void;
  end: (won: boolean) => void;
  later: (fn: () => void, ms: number) => void;
}

function createMatch(boss: BossInfo, hooks: Hooks, still: boolean) {
  const id = boss.id;
  const spec = {
    megapixel: { hp: 110, bw: 34, bh: 52, speed: 42 },
    surge: { hp: 100, bw: 36, bh: 34, speed: 52 },
    jank: { hp: 100, bw: 16, bh: 46, speed: 62 },
    php: { hp: 130, bw: 38, bh: 58, speed: 30 },
  }[id];
  const p = fighter(90, 1, 100, 12, 44);
  const b = fighter(232, -1, spec.hp, spec.bw, spec.bh);
  const shots: Shot[] = [];
  const bits: Bit[] = [];
  let time = ROUND_S;
  let clock = 0;
  let over = 0; // seconds since someone went down
  let shake = 0;
  const saidHalf = { p: false, b: false };
  let saidFix = false;
  let tick = 0;

  /* ---------- moves ---------- */
  const beam = (f: Fighter) => {
    shots.push({ kind: "beam", x: f.x + f.face * 14, y: f.y - 32, vx: 0, vy: 0, w: W, h: 9, mine: true, dmg: 24, t: 0, life: 0.32 });
    hooks.call(`${boss.fix}!`, 1300);
  };
  const PUNCH: Move = { pose: "punch", start: 0.06, act: 0.15, end: 0.27, reach: 12, dmg: 5, hy: [22, 36], kb: 70 };
  const KICK: Move = { pose: "kick", start: 0.12, act: 0.22, end: 0.42, reach: 16, dmg: 8, hy: [6, 22], kb: 120 };
  const FIX: Move = { pose: "fix", start: 0.32, act: 0.6, end: 0.82, reach: 0, dmg: 0, hy: [0, 0], kb: 0, fire: beam, armor: true };

  const throwPhoto = (f: Fighter) =>
    shots.push({ kind: "photo", x: f.x + f.face * 18, y: f.y - 58, vx: f.face * rnd(105, 150), vy: rnd(-150, -95), w: 9, h: 7, mine: false, dmg: 8, t: 0, life: 4 });
  const quakes = (f: Fighter) => {
    for (const dir of [-1, 1]) shots.push({ kind: "quake", x: f.x + dir * 22, y: FLOOR - 7, vx: dir * 135, vy: 0, w: 10, h: 7, mine: false, dmg: 9, t: 0, life: 3 });
    shake = still ? 0 : 0.18;
  };
  const wave = (f: Fighter) => shots.push({ kind: "wave", x: f.x + f.face * 12, y: FLOOR - 22, vx: f.face * 78, vy: 0, w: 6, h: 22, mine: false, dmg: 4, t: 0, life: 4, stun: 0.7 });
  const visitors = (f: Fighter) => {
    const cols = ["#ff8a5c", "#ffd166", "#b9a6ff"];
    cols.forEach((color, i) => shots.push({ kind: "visitor", x: f.x - f.face * (8 + i * 9), y: FLOOR - 9, vx: f.face * (78 + i * 16), vy: 0, w: 4, h: 9, mine: false, dmg: 3, t: 0, life: 5, color }));
  };
  const dash = (f: Fighter) => {
    f.st = "dash";
    f.t = 0;
    f.vx = f.face * 235;
    f.landed = false;
  };
  const BOSS: Record<string, Move> = {
    shove: { pose: "shove", start: 0.32, act: 0.42, end: 0.8, reach: 16, dmg: 7, hy: [8, 50], kb: 150 },
    throw: { pose: "throw", wind: "windup", start: 0.42, act: 0.45, end: 0.95, reach: 0, dmg: 0, hy: [0, 0], kb: 0, fire: throwPhoto },
    bump: { pose: "shove", start: 0.26, act: 0.36, end: 0.66, reach: 12, dmg: 6, hy: [0, 30], kb: 140 },
    call: { pose: "call", start: 0.5, act: 0.52, end: 0.95, reach: 0, dmg: 0, hy: [0, 0], kb: 0, fire: visitors },
    rush: { pose: "dash", wind: "windup", start: 0.55, act: 0.56, end: 0.57, reach: 0, dmg: 0, hy: [0, 0], kb: 0, fire: dash, tell: true },
    strike: { pose: "smash", start: 0.22, act: 0.32, end: 0.62, reach: 13, dmg: 8, hy: [16, 42], kb: 120 },
    wave: { pose: "wave", wind: "windup", start: 0.4, act: 0.42, end: 0.85, reach: 0, dmg: 0, hy: [0, 0], kb: 0, fire: wave },
    smash: { pose: "smash", wind: "windup", start: 0.5, act: 0.62, end: 1.05, reach: 24, dmg: 11, hy: [14, 50], kb: 170, armor: true, tell: true },
    slam: { pose: "slam", wind: "windup", start: 0.62, act: 0.66, end: 1.25, reach: 0, dmg: 0, hy: [0, 0], kb: 0, fire: quakes, armor: true, tell: true },
  };

  const startMove = (f: Fighter, m: Move) => {
    f.st = "atk";
    f.t = 0;
    f.mv = m;
    f.landed = false;
    f.fired = false;
    if (f.y >= FLOOR) f.vx = 0;
  };
  const set = (f: Fighter, st: St) => {
    if (f.st !== st) {
      f.st = st;
      f.t = 0;
    }
  };

  /* ---------- effects ---------- */
  const burst = (x: number, y: number, colors: string[], n = 6, speed = 70) => {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      bits.push({ x, y, vx: Math.cos(a) * rnd(speed * 0.4, speed), vy: Math.sin(a) * rnd(speed * 0.4, speed) - 30, t: 0, life: rnd(0.2, 0.38), color: colors[i % colors.length], s: i % 3 ? 1 : 2 });
    }
  };

  /* ---------- hits ---------- */
  const gap = () => Math.abs(b.x - p.x) - (b.bw + p.bw) / 2;
  const hurt = (d: Fighter, a: Fighter | null, dmg: number, kb: number, opts: { stun?: number; fromX: number; unblockable?: boolean }) => {
    if (d.st === "ko" || d.st === "away" || d.inv > 0) return false;
    const toward = Math.sign(opts.fromX - d.x) || -d.face; // where the hit comes from
    const isP = d === p;
    const blocking = isP && d.st === "block" && d.face === toward && !opts.unblockable;
    if (opts.stun) d.stun = opts.stun; // a repaint wave freezes, blocked or not: jump it
    if (blocking) {
      d.hp -= Math.max(1, Math.ceil(dmg * 0.2));
      d.vx = -toward * 60;
      d.meter = Math.min(100, d.meter + 3);
      burst(d.x + toward * 7, d.y - 30, ["#86dcc4", "#e8f6ff"], 4, 50);
    } else {
      d.hp -= dmg;
      const armored = !isP && d.st === "atk" && d.mv?.armor && d.t < d.mv.start;
      if (!armored) {
        d.st = "hurt";
        d.t = 0;
        d.mv = null;
        d.vx = -toward * kb;
      }
      d.inv = isP ? 0.35 : 0.08;
      if (isP) p.meter = Math.min(100, p.meter + 6);
      burst(d.x + toward * (d.bw / 2), d.y - d.bh * 0.6, ["#fff4e6", "#ffb45e", "#ff8a5c"], dmg >= 9 ? 9 : 6, dmg >= 9 ? 95 : 70);
      if (dmg >= 9 && !still) shake = 0.16;
      if (id === "php" && !isP) bits.push({ x: d.x, y: d.y - 40, vx: -toward * 60, vy: -120, t: 0, life: 0.6, color: "#6b6385", s: 3 }); // a brick comes off
      if (!isP) {
        p.meter = Math.min(100, p.meter + 10);
        // a long string of hits: it shrugs the rest off and pushes back
        d.combo = d.comboT > 0 ? d.combo + 1 : 1;
        d.comboT = 0.9;
        if (d.combo >= 4) {
          d.combo = 0;
          d.inv = 0.7;
          p.vx = d.face * 170;
          if (p.st !== "ko") set(p, "hurt");
        }
      }
    }
    if (a) a.landed = true;
    if (d.hp <= 0) {
      d.hp = 0;
      d.st = "ko";
      d.t = 0;
      d.vx = -toward * 90;
      d.mv = null;
    }
    return true;
  };

  /** does f's move reach d now? */
  const reaches = (f: Fighter, m: Move, d: Fighter) => {
    const front = f.x + f.face * (f.bw / 2);
    const x0 = Math.min(front, front + f.face * m.reach);
    const x1 = Math.max(front, front + f.face * m.reach);
    if (x1 < d.x - d.bw / 2 || x0 > d.x + d.bw / 2) return false;
    const y0 = f.y - m.hy[1];
    const y1 = f.y - m.hy[0];
    return !(y1 < d.y - d.bh || y0 > d.y);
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
    if (p.stun > 0) {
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
      // in the air: a kick on the way down
      if (press("kick") || press("punch")) startMove(p, KICK);
      return;
    }
    if (press("fix") && p.meter >= 100) {
      p.meter = 0;
      return startMove(p, FIX);
    }
    if (press("punch")) return startMove(p, PUNCH);
    if (press("kick")) return startMove(p, KICK);
    if (press("up")) {
      p.vy = -238;
      p.vx = dir * 82;
      return set(p, "air");
    }
    if (held.has("down")) {
      p.vx = 0;
      return set(p, "block");
    }
    p.vx = dir * 74;
    set(p, dir ? "walk" : "idle");
  };

  /* ---------- the bosses ---------- */
  const think = (dt: number) => {
    if (b.st === "ko" || p.st === "ko") return;
    b.cd -= dt;
    b.sp -= dt;
    b.comboT -= dt;
    if (b.st === "hurt") {
      if (b.t > 0.3) set(b, "idle");
      return;
    }
    if (b.st === "atk" || b.st === "dash") return;
    if (b.st === "away") {
      // Jank 25 turns up behind Emir, and strikes
      if (b.t > 0.35) {
        b.x = clamp(p.x - p.face * 26, 14, W - 14);
        b.face = b.x < p.x ? 1 : -1;
        b.drawX = b.x;
        startMove(b, BOSS.strike);
      }
      return;
    }
    b.face = p.x > b.x ? 1 : -1;
    const g = gap();
    const speed = spec.speed * (b.fixed ? 0.8 : 1);
    const walk = (dir: number) => {
      b.vx = dir * speed;
      set(b, dir ? "walk" : "idle");
    };
    if (id === "megapixel") {
      if (g < 20 && b.cd <= 0) return startMove(b, BOSS.shove), (b.cd = rnd(0.9, 1.4));
      if (g >= 36 && b.cd <= 0) return startMove(b, BOSS.throw), (b.cd = rnd(1.3, 2.1));
      walk(g > 105 ? b.face : g < 48 && Math.abs(b.x - W / 2) < 120 ? -b.face : 0);
    } else if (id === "surge") {
      if (b.sp <= 0) return startMove(b, BOSS.call), (b.sp = rnd(5.5, 7.5));
      if (g < 14 && b.cd <= 0) return startMove(b, BOSS.bump), (b.cd = rnd(0.8, 1.2));
      if (g > 34 && b.cd <= 0) return startMove(b, BOSS.rush), (b.cd = rnd(2.2, 3.2));
      walk(g > 70 ? b.face : g < 30 ? -b.face : 0);
    } else if (id === "jank") {
      if (b.sp <= 0 && g > 20) {
        b.sp = b.fixed ? rnd(6, 8) : rnd(3.6, 5);
        set(b, "away");
        burst(b.x, b.y - 24, ["#5ee7df", "#ff5aa0"], 6, 40);
        return;
      }
      if (g < 14 && b.cd <= 0) return startMove(b, BOSS.strike), (b.cd = rnd(0.9, 1.3));
      if (g > 40 && b.cd <= 0) return startMove(b, BOSS.wave), (b.cd = rnd(1.8, 2.6));
      walk(g > 60 ? b.face : g < 24 ? -b.face : 0);
    } else {
      if (b.sp <= 0 || (g > 70 && b.cd <= 0)) return startMove(b, BOSS.slam), (b.sp = rnd(5, 6.5)), (b.cd = rnd(1.2, 1.8));
      if (g < 26 && b.cd <= 0) return startMove(b, BOSS.smash), (b.cd = rnd(1.1, 1.6));
      walk(g > 18 ? b.face : 0);
    }
  };

  /* ---------- one step ---------- */
  const runMove = (f: Fighter, other: Fighter) => {
    const m = f.mv;
    if (f.st !== "atk" || !m) return;
    if (!f.fired && f.t >= m.start) {
      f.fired = true;
      m.fire?.(f);
      if (f.st !== "atk") return; // the fire turned it into something else (a dash)
    }
    if (m.dmg && f.t >= m.start && f.t < m.act && !f.landed && reaches(f, m, other)) hurt(other, f, m.dmg, m.kb, { fromX: f.x });
    if (m.dmg && f === p && f.t >= m.start && f.t < m.act) {
      // a punch or a kick also stops the visitors running at him
      for (const s of shots) if (s.kind === "visitor" && !s.dead && Math.abs(s.x - (f.x + f.face * (f.bw / 2 + m.reach / 2))) < m.reach / 2 + 3) {
        s.dead = true;
        burst(s.x, s.y + 3, [s.color ?? "#fff", "#fff4e6"], 4, 50);
      }
    }
    if (f.t >= m.end) {
      f.mv = null;
      set(f, f.y < FLOOR ? "air" : "idle");
    }
  };

  const physics = (f: Fighter, dt: number) => {
    f.t += dt;
    if (f.inv > 0) f.inv -= dt;
    if (f.y < FLOOR || f.vy < 0) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= FLOOR) {
        f.y = FLOOR;
        f.vy = 0;
        burst(f.x, FLOOR - 1, ["#5a4560", "#6a5570"], 3, 30);
        if (f.st === "air" || (f.st === "atk" && f.mv === KICK)) {
          f.mv = null;
          set(f, "idle");
        }
      }
    }
    if (f.st === "hurt" || f.st === "ko" || f.st === "block") f.vx *= Math.exp(-dt * 7);
    if (f.st === "dash") {
      // the Surge charges: once, until a wall or 200 px
      if (!f.landed && Math.abs(f.x - p.x) < (f.bw + p.bw) / 2 && p.y > FLOOR - 26) {
        hurt(p, f, 9, 180, { fromX: f.x });
        f.landed = true;
        f.t = 0.85; // it stops on him
      }
      if (f.t > 0.85 || f.x <= f.bw / 2 + 4 || f.x >= W - f.bw / 2 - 4) {
        f.vx = 0;
        set(f, "idle");
      }
      if (Math.floor(f.t * 30) % 3 === 0) burst(f.x - f.face * 16, FLOOR - 2, ["#5a4560"], 1, 20);
    }
    f.x = clamp(f.x + f.vx * dt, f.bw / 2 + 4, W - f.bw / 2 - 4);
  };

  const step = (dt: number) => {
    clock += dt;
    tick++;
    if (shake > 0) shake -= dt;
    if (over === 0 && time > 0) time = Math.max(0, time - dt);
    control(dt);
    think(dt);
    physics(p, dt);
    physics(b, dt);
    runMove(p, b);
    runMove(b, p);
    // facing each other, and never through each other
    if (p.y >= FLOOR && p.st !== "atk" && p.st !== "hurt" && p.st !== "ko") p.face = b.x > p.x ? 1 : -1;
    const overlap = (p.bw + b.bw) / 2 - Math.abs(b.x - p.x);
    if (overlap > 0 && b.st !== "away" && p.y > FLOOR - b.bh + 6) {
      const dir = b.x >= p.x ? 1 : -1;
      p.x = clamp(p.x - dir * overlap * 0.7, p.bw / 2 + 4, W - p.bw / 2 - 4);
      b.x = clamp(b.x + dir * overlap * 0.3, b.bw / 2 + 4, W - b.bw / 2 - 4);
    }
    // Jank 25 drops frames: it is drawn where it was a moment ago, until the fix
    if (b.fixed || id !== "jank" || tick % 3 === 0) b.drawX = b.x;

    // shots
    for (const s of shots) {
      s.t += dt;
      if (s.kind === "photo") s.vy += 300 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.kind === "photo" && s.y + s.h >= FLOOR) {
        s.dead = true;
        burst(s.x, FLOOR - 3, ["#d4a94e", "#ff9a6a"], 4, 45);
      }
      if (s.t > s.life || s.x < -20 || s.x > W + 20) s.dead = true;
      if (s.dead) continue;
      if (s.kind === "beam") {
        // the fix: clears what is in its way, and reaches the boss unless it is not there
        const x0 = Math.min(s.x, s.x + p.face * s.w);
        const x1 = Math.max(s.x, s.x + p.face * s.w);
        for (const o of shots) if (!o.mine && !o.dead && o.x > x0 && o.x < x1 && Math.abs(o.y - s.y) < 30) {
          o.dead = true;
          burst(o.x, o.y, ["#ffe7b8", "#fff"], 3, 40);
        }
        if (!s.dead && s.dmg && b.x + b.bw / 2 > x0 && b.x - b.bw / 2 < x1 && b.y - b.bh < s.y + s.h && b.y > s.y) {
          if (hurt(b, null, s.dmg, 160, { fromX: p.x, unblockable: true })) {
            s.dmg = 0;
            if (id === "jank") b.fixed = true;
          }
        }
        continue;
      }
      // the boss's: on Emir?
      if (s.x + s.w / 2 > p.x - p.bw / 2 && s.x - s.w / 2 < p.x + p.bw / 2 && s.y + s.h > p.y - p.bh && s.y < p.y) {
        hurt(p, null, s.dmg, s.kind === "quake" ? 130 : 90, { fromX: s.x - s.vx, stun: s.stun });
        s.dead = true;
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].dead) shots.splice(i, 1);
    for (const bit of bits) {
      bit.t += dt;
      bit.vy += 240 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
    }
    for (let i = bits.length - 1; i >= 0; i--) if (bits[i].t > bits[i].life) bits.splice(i, 1);

    // what the screen reader hears: halves, the fix ready, the end
    if (!saidHalf.b && b.hp <= b.max / 2) (saidHalf.b = true), hooks.say(`${boss.name} is at half health.`);
    if (!saidHalf.p && p.hp <= p.max / 2) (saidHalf.p = true), hooks.say("Emir is at half health.");
    if (!saidFix && p.meter >= 100) (saidFix = true), hooks.say(`The fix is ready: press L for ${boss.fix}.`);
    if (p.meter < 100) saidFix = false;

    // the end: a K.O., or the time runs out
    if (over === 0 && (p.st === "ko" || b.st === "ko" || time <= 0)) {
      over = clock;
      const won = b.st === "ko" || (p.st !== "ko" && time <= 0 && b.hp / b.max <= p.hp / p.max);
      if (time <= 0 && p.st !== "ko" && b.st !== "ko") (won ? b : p).st = "ko";
      hooks.call(time <= 0 ? "Time!" : won && p.hp === p.max ? "Perfect!" : "K.O.!", 1500);
      hooks.later(() => set(won ? p : b, "win"), 500);
      hooks.later(() => hooks.end(won), 1900);
    }
  };

  /* ---------- drawing ---------- */
  const poseOf = (f: Fighter): Pose => {
    if (f.st === "atk" && f.mv) return f.t < f.mv.start && f.mv.wind ? f.mv.wind : f.t < f.mv.start && f === p ? (f.mv.pose === "fix" ? "fix" : "idle") : f.mv.pose;
    if (f.st === "dash") return "dash";
    return f.st === "atk" ? "idle" : (f.st as Pose);
  };
  const view = (f: Fighter, x = f.x): View => ({ x, y: f.y, f: f.face, pose: poseOf(f), t: f.t, time: clock, fixed: f.fixed });

  const draw = (c: CanvasRenderingContext2D, backdrop: HTMLCanvasElement) => {
    const sx = shake > 0 ? Math.round(rnd(-2, 2)) : 0;
    c.setTransform(1, 0, 0, 1, sx, 0);
    c.drawImage(backdrop, 0, 0);
    // shadows
    c.fillStyle = "rgba(10, 4, 16, 0.35)";
    for (const f of [b, p]) {
      if (f.st === "away") continue;
      const w = Math.max(6, f.bw - (FLOOR - f.y) * 0.3);
      c.fillRect(Math.round(f.x - w / 2), FLOOR - 1, Math.round(w), 3);
    }
    // the floor's shots go under the fighters
    for (const s of shots) {
      if (s.kind === "quake") {
        c.fillStyle = "#8a82a5";
        c.fillRect(Math.round(s.x - 5), FLOOR - 7, 10, 7);
        c.fillStyle = "#b9a6ff";
        c.fillRect(Math.round(s.x - 3), FLOOR - 10, 6, 3);
      } else if (s.kind === "wave") {
        for (let i = 0; i < 6; i++) {
          c.fillStyle = i % 2 ? "#ff5aa0" : "#5ee7df";
          c.fillRect(Math.round(s.x - 3 + (i % 3)), Math.round(s.y + i * 4), 6, 3);
        }
      } else if (s.kind === "visitor") drawVisitor(c, s.x, FLOOR, s.vx > 0 ? 1 : -1, s.t, s.color ?? "#fff");
    }
    drawBoss(c, id, view(b, b.drawX));
    // a moment after a hit he cannot be hit again: he shows it see-through (steady, no blinking)
    c.globalAlpha = p.inv > 0 && p.st !== "ko" ? 0.65 : 1;
    drawEmir(c, view(p));
    c.globalAlpha = 1;
    // what flies
    for (const s of shots) {
      if (s.kind === "photo") {
        c.fillStyle = "#d4a94e";
        c.fillRect(Math.round(s.x - 5), Math.round(s.y), 10, 8);
        c.fillStyle = Math.floor(s.t * 8) % 2 ? "#ff9a6a" : "#ffcf8a";
        c.fillRect(Math.round(s.x - 4), Math.round(s.y + 1), 8, 6);
      } else if (s.kind === "beam") {
        const x0 = Math.round(Math.min(s.x, s.x + p.face * s.w));
        const k = 1 - s.t / s.life;
        c.fillStyle = `rgba(255, 199, 119, ${0.35 + 0.4 * k})`;
        c.fillRect(x0, Math.round(s.y - 1), s.w, s.h + 2);
        c.fillStyle = `rgba(255, 242, 212, ${0.5 + 0.4 * k})`;
        c.fillRect(x0, Math.round(s.y + 3), s.w, 3);
      }
    }
    for (const bit of bits) {
      c.globalAlpha = 1 - bit.t / bit.life;
      c.fillStyle = bit.color;
      c.fillRect(Math.round(bit.x), Math.round(bit.y), bit.s, bit.s);
    }
    c.globalAlpha = 1;
    // a "!" over a boss winding up a big one, or where Jank 25 is about to turn up
    const tell = b.st === "atk" && !!b.mv?.tell && b.t < b.mv.start;
    if (tell || (b.st === "away" && id === "jank")) pixText(c, "!", Math.round(b.st === "away" ? clamp(p.x - p.face * 26, 14, W - 14) : b.drawX) - 4, Math.round(b.y - b.bh - 18), "#ffb45e", 2);
    c.setTransform(1, 0, 0, 1, 0, 0);
  };

  return {
    p,
    b,
    get time() {
      return time;
    },
    get over() {
      return over;
    },
    held,
    press: (a: string) => pressedAt.set(a, clock),
    step,
    draw,
  };
}

/* ------------------------------------------------------------- the page */

const KEYS: Record<string, string> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up", Space: "up", ArrowDown: "down", KeyS: "down",
  KeyJ: "punch", KeyZ: "punch", KeyK: "kick", KeyX: "kick", KeyL: "fix", KeyC: "fix",
};

export interface FightOptions {
  /** where the game is: its page, or the dialog over the ride */
  root?: Document | HTMLElement;
  /** brings a part into view; by default the page scrolls to it (a dialog scrolls itself instead) */
  reveal?: (el: HTMLElement) => void;
  /** the boss to fight at once: the one picked at its stop on the ride */
  first?: string;
  /** "All bosses" where they are not listed here: back to their stop */
  leave?: () => void;
}

export function initFight({ root = document, reveal, first, leave }: FightOptions = {}): Cleanup {
  const arena = root.querySelector<HTMLElement>("[data-arena]");
  const canvas = arena?.querySelector<HTMLCanvasElement>("[data-fight-canvas]");
  const ctx = canvas?.getContext("2d");
  const dataEl = root.querySelector("[data-boss-data]");
  if (!arena || !canvas || !ctx || !dataEl) return () => {};
  const bosses = JSON.parse(dataEl.textContent ?? "[]") as BossInfo[];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const list = root.querySelector<HTMLElement>("[data-bosses]");
  const result = root.querySelector<HTMLElement>("[data-result]");
  /** as before a fight (the list again), whatever was showing when the game last stopped */
  const reset = () => {
    arena.hidden = true;
    if (result) result.hidden = true;
    if (list) list.hidden = false;
  };
  reset();
  const bring = (el: HTMLElement) => (reveal ? reveal(el) : el.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" }));
  /** focus that scrolls the way the game is shown: the page by itself, a dialog through reveal */
  const focusOn = (el: HTMLElement | null | undefined, shown: HTMLElement | null | undefined = el) => {
    if (!el) return;
    if (!reveal) return el.focus();
    el.focus({ preventScroll: true });
    if (shown) reveal(shown);
  };
  const $ = <T extends HTMLElement>(sel: string, root: ParentNode = arena) => root.querySelector<T>(sel);
  const hpBars = [$("[data-hp='p']"), $("[data-hp='b']")];
  const meter = $("[data-meter]");
  const meterBox = meter?.parentElement;
  const timeEl = $("[data-time]");
  const callEl = $("[data-call]");
  const status = $("[data-fight-status]");
  const pausePanel = $("[data-pause-panel]");
  const bossName = $("[data-boss-name]");

  const backdrop = document.createElement("canvas");
  backdrop.width = W;
  backdrop.height = 180;
  const bctx = backdrop.getContext("2d");
  if (bctx) drawBackdrop(bctx);

  /* ---------- the fight ---------- */
  let match: ReturnType<typeof createMatch> | null = null;
  let boss: BossInfo | null = null;
  let frame = 0;
  let last = 0;
  let acc = 0;
  let phase: "intro" | "fight" | "paused" | "done" = "done";
  /** seconds of the round call left, and the phase a pause returns to */
  let intro = 0;
  let resumeTo: "intro" | "fight" = "fight";
  let callTimer = 0;
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

  const call = (text: string, ms = 900) => {
    if (!callEl) return;
    callEl.textContent = text;
    callEl.hidden = false;
    callEl.classList.remove("is-on");
    void callEl.offsetWidth; // play its pop again
    callEl.classList.add("is-on");
    clearTimeout(callTimer);
    callTimer = window.setTimeout(() => (callEl.hidden = true), ms);
  };
  const say = (text: string) => {
    if (status) status.textContent = text;
  };

  const hud = () => {
    if (!match) return;
    const { p, b } = match;
    hpBars[0]?.style.setProperty("transform", `scaleX(${(p.hp / p.max).toFixed(3)})`);
    hpBars[1]?.style.setProperty("transform", `scaleX(${(b.hp / b.max).toFixed(3)})`);
    meter?.style.setProperty("transform", `scaleX(${(p.meter / 100).toFixed(3)})`);
    meterBox?.classList.toggle("is-full", p.meter >= 100);
    const secs = String(Math.ceil(match.time));
    if (timeEl && timeEl.textContent !== secs) timeEl.textContent = secs;
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (!match) return;
    if (phase === "paused") return;
    if (phase === "intro" && (intro -= dt) <= 0) begin();
    if (phase === "fight") {
      acc += dt;
      while (acc >= STEP) {
        match.step(STEP);
        acc -= STEP;
      }
    }
    match.draw(ctx, backdrop);
    hud();
  };

  const end = (won: boolean) => {
    if (!boss) return;
    phase = "done";
    cancelAnimationFrame(frame);
    if (won) beat(boss.id);
    show(won ? "won" : "lost");
  };

  const start = (id: string) => {
    const next = bosses.find((x) => x.id === id);
    if (!next) return;
    boss = next;
    timers.splice(0).forEach(clearTimeout);
    match = createMatch(next, { call, say, end, later }, still);
    if (bossName) bossName.textContent = next.name;
    const tip = `${next.moves.join(". ")}.`;
    const [tipName, tipText] = [$("[data-tip-name]"), $("[data-tip]")];
    if (tipName) tipName.textContent = `${next.name}:`;
    if (tipText) tipText.textContent = tip;
    if (result) result.hidden = true;
    if (list) list.hidden = true;
    arena.hidden = false;
    if (pausePanel) pausePanel.hidden = true;
    bring(arena);
    arena.focus({ preventScroll: true });
    phase = "intro";
    acc = 0;
    last = 0;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
    intro = 1;
    say(`Round 1: Emir against ${next.name}. ${tip}`);
    call("Ronde 1", 900);
  };
  /** after the round call (counted in the loop, so a pause holds it) */
  const begin = () => {
    phase = "fight";
    call("Tanding!", 800);
    say("Fight!");
  };

  const pause = (on: boolean) => {
    if (on ? phase !== "fight" && phase !== "intro" : phase !== "paused") return;
    if (on) resumeTo = phase === "intro" ? "intro" : "fight";
    phase = on ? "paused" : resumeTo;
    if (pausePanel) pausePanel.hidden = !on;
    match?.held.clear();
    const btn = $<HTMLButtonElement>("[data-fight-pause]");
    btn?.setAttribute("aria-pressed", String(on));
    if (on) $<HTMLButtonElement>("[data-resume]")?.focus();
    else arena.focus({ preventScroll: true });
    say(on ? "Paused." : "Back to the fight.");
  };

  /** the story, after a K.O. (won), a loss, or skipping the fight */
  const show = (how: "won" | "lost" | "skipped") => {
    if (!boss || !result) return;
    arena.hidden = true;
    result.hidden = false;
    result.dataset.how = how;
    const set = (sel: string, text: string) => {
      const el = result.querySelector<HTMLElement>(sel);
      if (el) el.textContent = text;
    };
    const no = bosses.indexOf(boss) + 1;
    set("[data-r-tag]", `Boss ${no} of ${bosses.length}`); // a win also shows the K.O. chip before it
    set("[data-r-title]", how === "won" ? `${boss.name} is down!` : how === "lost" ? "Emir is down." : boss.name);
    set("[data-r-line]", how === "lost" ? `${boss.name} won this round. In real life: ${boss.koLine.charAt(0).toLowerCase()}${boss.koLine.slice(1)}` : boss.koLine);
    // its picture: down if it was beaten, now or before; standing after a loss
    const down = beaten();
    for (const el of result.querySelectorAll<HTMLElement>("[data-r-boss]")) {
      const shown = el.dataset.rBoss === boss.id;
      el.hidden = !shown;
      el.classList.toggle("is-ko", shown && how !== "lost" && down.has(boss.id));
    }
    const story = result.querySelector<HTMLElement>("[data-r-story]");
    if (story) story.replaceChildren(...boss.story.map((t) => Object.assign(document.createElement("p"), { textContent: t })));
    const link = result.querySelector<HTMLAnchorElement>("[data-r-link]");
    if (link) {
      link.href = boss.from.href;
      link.textContent = `${boss.from.cta} →`;
    }
    const nextBoss = bosses.find((x) => !down.has(x.id) && x.id !== boss?.id);
    const nextBtn = result.querySelector<HTMLButtonElement>("[data-r-next]");
    if (nextBtn) {
      nextBtn.hidden = how === "lost" || !nextBoss;
      nextBtn.dataset.fight = nextBoss?.id ?? "";
      nextBtn.textContent = nextBoss ? `Next: ${nextBoss.name}` : "";
    }
    const again = result.querySelector<HTMLButtonElement>("[data-r-again]");
    if (again) {
      again.dataset.fight = boss.id;
      again.textContent = how === "lost" ? "Rematch" : "Fight again";
    }
    const all = bosses.every((x) => down.has(x.id));
    set("[data-r-all]", how === "won" && all ? "All of them down. Every one was a real day at work." : "");
    say(how === "won" ? `K.O.! ${boss.name} is down. ${boss.koLine}` : how === "lost" ? `Emir is down. ${boss.name} won this round.` : `${boss.name}: the story.`);
    focusOn(result.querySelector<HTMLElement>("[data-r-title]"), result);
  };

  const back = () => {
    phase = "done";
    cancelAnimationFrame(frame);
    timers.splice(0).forEach(clearTimeout);
    if (leave) return leave();
    reset();
    const btn = (boss && root.querySelector<HTMLElement>(`[data-boss="${boss.id}"] [data-fight]`)) ?? root.querySelector<HTMLElement>("[data-fight]");
    focusOn(btn, btn?.closest<HTMLElement>("[data-boss]"));
  };

  /* ---------- input ---------- */
  const onKey = (e: KeyboardEvent) => {
    if (!match || arena.hidden) return;
    if (e.key === "Escape" || e.code === "KeyP") {
      if (e.type === "keydown" && !e.repeat) pause(phase !== "paused");
      e.preventDefault();
      return;
    }
    const act = KEYS[e.code];
    if (!act || (e.target as HTMLElement).closest("[data-pause-panel], .fight-bar")) return;
    e.preventDefault();
    if (e.type === "keydown") {
      if (!e.repeat && phase === "fight") match.press(act);
      match.held.add(act);
    } else match.held.delete(act);
  };
  const pads = [...arena.querySelectorAll<HTMLElement>("[data-act]")];
  const onPadDown = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const act = el.dataset.act ?? "";
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    el.classList.add("is-down");
    if (phase === "fight") match?.press(act);
    match?.held.add(act);
  };
  const onPadUp = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    el.classList.remove("is-down");
    match?.held.delete(el.dataset.act ?? "");
  };
  const onClick = (e: Event) => {
    const t = (e.target as Element).closest<HTMLElement>("[data-fight], [data-fight-pause], [data-resume], [data-quit], [data-fight-skip], [data-r-back]");
    if (!t) return;
    if (t.matches("[data-fight]")) start(t.dataset.fight ?? "");
    else if (t.matches("[data-fight-pause]")) pause(phase !== "paused");
    else if (t.matches("[data-resume]")) pause(false);
    else if (t.matches("[data-fight-skip]")) {
      phase = "done";
      cancelAnimationFrame(frame);
      show("skipped");
    } else back();
  };
  const noMenu = (e: Event) => e.preventDefault();
  const onBlur = () => {
    match?.held.clear();
    if (phase === "fight" || phase === "intro") pause(true);
  };
  const onHidden = () => document.hidden && onBlur();

  arena.addEventListener("keydown", onKey);
  arena.addEventListener("keyup", onKey);
  pads.forEach((el) => {
    el.addEventListener("pointerdown", onPadDown);
    el.addEventListener("pointerup", onPadUp);
    el.addEventListener("pointercancel", onPadUp);
    el.addEventListener("contextmenu", noMenu);
  });
  root.addEventListener("click", onClick);
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onHidden);
  if (first) start(first);

  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(callTimer);
    timers.forEach(clearTimeout);
    arena.removeEventListener("keydown", onKey);
    arena.removeEventListener("keyup", onKey);
    pads.forEach((el) => {
      el.removeEventListener("pointerdown", onPadDown);
      el.removeEventListener("pointerup", onPadUp);
      el.removeEventListener("pointercancel", onPadUp);
      el.removeEventListener("contextmenu", noMenu);
    });
    root.removeEventListener("click", onClick);
    window.removeEventListener("blur", onBlur);
    document.removeEventListener("visibilitychange", onHidden);
    phase = "done";
    reset();
  };
}
