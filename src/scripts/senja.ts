/**
 * Kejar senja ("chase the dusk"), the game at the last stop: ride Emir through the evening
 * jam to the finish before the sun is down. The sun is the clock, and it waits a moment
 * for whoever slips through a tight gap. Into the back of someone, and it starts again
 * from the lights.
 *
 * It is played in the ride's own scene, which ride.ts lends it: the camera tips down
 * until the road has three lanes, and the same skyline, trains, lamps and rider go on
 * from where they stood. jam.ts has the traffic and the rules; here is how it looks, the
 * controls, the sky, the crash and the finish (both drawn in lib/finish.ts).
 *
 * Everything on the road has one scale: m px to the metre in the middle lane, a tenth
 * less in the far one and a tenth more in the near one. Loaded as its stop comes near
 * (app.ts), only for those whose device does not ask for less motion.
 */
import { GATE, LINE, burst, finishLine, gate } from "../lib/finish";
import { vehicles, type VehicleKind } from "../lib/vehicles";
import { FRONT, TIGHTS, pace, playJam, type Car, type Jam, type JamEvent } from "./jam";
import type { Guest, Stage } from "./ride";
import { bestLeft, keepLeft, seconds, sunsetWords } from "./senjaTime";
import { share } from "./share";

const RIDE_S = 45; // through the jam
const SUN_S = 36; // until the sun is down: it takes a few tight gaps to beat it
const GIFT_S = 3; // for each of them
const KM = 3; // what the sign at the lights says
const TOP = 40 / 3.6; // m/s: the speed limit from the sign at the start of the ride
const SPRINT = 14; // m of free road between the jam and the finish
const PAST = 6.8; // m past it to a stand, where there is room for it
const SCOOTER_W = 2.474; // m, the width of its picture
const GROUND = 0.1082; // where its wheels stand, up from the foot of the picture
const FRONT_WHEEL = 0.297; // and where the front one is, from the middle: both as a share of that picture
/** where wheels stand in the far, the middle and the near lane, up from the foot of the road */
const LANES = [0.715, 0.4, 0.065];
/** the dashes between them (senja.css): one period in px, and how large the world is there */
const DASH = 190;
const DASHES = [0.95, 1.05];
const TILT_S = 0.95;
const COUNT_S = 0.62;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * clamp01(t);
const smooth = (t: number) => t * t * (3 - 2 * t);
/** how large things are in a lane: 1 in the middle one, 0.8 on the pavement (-1) */
const depth = (y: number) => 0.9 + 0.1 * y;

const kinds = Object.entries(vehicles).map(([id, d]) => ({ id, len: (d.body[1] - d.body[0]) / 40 }));

/** what they call you, by the seconds of sun left */
const RANKS: [number, string, string][] = [
  [11.5, "Anak Jakarta!", "Nobody knows this jam like you do."],
  [4, "Lolos!", "Through the jam, with daylight to spare."],
  [0, "Nyaris!", "The last light was right behind you."],
  [-Infinity, "Kemalaman!", "The sun was faster. Every tight gap holds it up for 3 seconds."],
];
/** whom he ran into, and what they have to say about it */
const HIT: Record<VehicleKind, [string, string]> = {
  bajaj: ["a bajaj", "Woi!"],
  angkot: ["an angkot", "Woi, Bang!"],
  mpv: ["a family car", "Eh, eh, eh!"],
  taxi: ["a taxi", "Argo jalan, Bang!"],
  hatch: ["a hatchback", "Mobil baru!"],
  pickup: ["a pickup", "Lemari saya!"],
  ojol: ["an ojol", "Aduh, Bang!"],
  courier: ["a courier", "Paket orang!"],
  family: ["a scooter", "Astaga!"],
  kopi: ["a coffee bike", "Kopi saya!"],
};

interface Game {
  dlg: HTMLDialogElement;
  borrow(guest: Guest): Promise<Stage>;
  /** the page may scroll again: called just before the scene goes back to the ride */
  free(): void;
  /** the dialog closes */
  close(): void;
}

/** Starts the game in its open dialog (Senja.astro); returns the way to break it off. */
export function startSenja({ dlg, borrow, free, close }: Game): () => void {
  const $ = <T extends HTMLElement = HTMLElement>(name: string) => dlg.querySelector<T>(`[data-sj-${name}]`)!;
  const html = document.documentElement;
  const touch = matchMedia("(pointer: coarse)").matches;
  const [play, call, hint, pops, dip] = [$("play"), $("call"), $("hint"), $("pops"), $("dip")];
  const [pausedBox, result] = [$("paused"), $("result")];
  const hud = { km: $("km"), fill: $("fill"), dot: $("dot"), sun: $("sun"), left: $("left") };
  const ac = new AbortController();
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  const say = (text: string) => ($("status").textContent = text);
  const text = (el: HTMLElement, s: string) => el.textContent !== s && (el.textContent = s);

  let stage: Stage | null = null;
  let over = false; // left for good
  let wasPaused = false; // the ride's own pause button, before the game

  /* ---------- what the game adds to the scene ---------- */
  const added: HTMLElement[] = [];
  const add = (cls: string, put: (el: HTMLElement) => void) => {
    const el = document.createElement("div");
    el.className = cls;
    put(el);
    added.push(el);
    return el;
  };
  /** one picture for each kind of vehicle: there are never two of a kind in sight */
  interface Drawn {
    el: HTMLElement;
    say: HTMLElement;
    /** from the picture's edge to the rear bumper, m */
    tail: number;
    z: number;
    on: boolean;
    braking: boolean;
  }
  const drawn = new Map<string, Drawn>();
  const build = ({ world, rider }: Stage) => {
    const at = (sel: string) => world.querySelector<HTMLElement>(sel)!;
    const [sky, road, signs, lights] = [at(".sky"), at(".road"), at(".signs"), at("[data-lights]")];
    const dark = add("sj-dark", (el) => sky.prepend(el));
    const glow = add("sj-glow", (el) => sky.prepend(el));
    const tarmac = add("sj-tarmac", (el) => road.after(el));
    const shade = add("sj-shade", (el) => tarmac.after(el));
    const near = add("sj-line", (el) => shade.after(el));
    const far = add("sj-line", (el) => shade.after(el));
    const finish = add("sj-finish", (el) => signs.after(el));
    finish.innerHTML = gate + finishLine;
    const bang = add("sj-bang", (el) => rider.after(el));
    bang.innerHTML = `${burst}<b>Gubrak!</b>`;
    add("sj-dizzy", (el) => rider.append(el)).innerHTML = "<i></i><i></i><i></i>";
    for (const [id, d] of Object.entries(vehicles) as [VehicleKind, (typeof vehicles)[VehicleKind]][]) {
      const el = add("sj-car", (e) => rider.before(e));
      const brake = d.tail ? `<i class="brake" style="left:${((d.tail[0] / d.w) * 100).toFixed(1)}%;top:${d.tail[1]}%"></i>` : "";
      el.innerHTML = `<svg viewBox="0 0 ${d.w} 100">${d.svg}</svg>${brake}<b class="sj-say"></b>`;
      el.dataset.sjCar = id;
      drawn.set(id, { el, say: el.querySelector<HTMLElement>(".sj-say")!, tail: d.body[0] / 40, z: 1, on: false, braking: false });
    }
    return { world, road, tarmac, sun: at(".sun"), glow, dark, shade, lines: [far, near], finish, bang, lights, count: lights.querySelector("[data-lights-count]") };
  };
  let scene: ReturnType<typeof build>;

  /* ---------- sizes ---------- */
  /** the screen, the road (height), px to the metre, where he rides (x), metres in front of him and in the picture */
  const g = { w: 1, h: 1, kerb: 1, lift: 0, road: 1, m: 1, x: 0, ahead: 1, view: 1 };
  /** his picture in the ride: its middle, the line its wheels stand on, its size */
  const own = { x: 0, y: 0, w: 1, h: 1 };
  /** the sun: its size here and in the ride (as a share of it), its middle there, and in px over
   * the horizon: there, as the game begins, and with its time up */
  const sun = { size: 1, from: 1, y: 0, start: 0, high: 0, low: 0 };
  const measure = () => {
    const { world, rider } = stage!;
    g.w = innerWidth;
    g.h = world.offsetHeight;
    g.kerb = scene.road.offsetHeight;
    g.lift = scene.tarmac.offsetHeight;
    g.road = g.kerb + g.lift;
    // how much road there is to see: less of it on a narrow screen, so that everyone stays large enough
    const show = mix(10.8, 18.5, (g.w - 390) / 810);
    g.m = Math.min(g.w / show, (0.33 * g.road) / 1.72);
    g.x = Math.max(12, 0.025 * g.w) + 1.06 * g.m;
    g.view = g.w / g.m;
    g.ahead = (g.w - g.x) / g.m - FRONT;
    world.style.setProperty("--sj-m", `${g.m.toFixed(2)}px`);
    dlg.style.setProperty("--sj-room", `${(g.w - gateX() - past() - 1.35 * k() - 16).toFixed(0)}px`);
    own.w = rider.offsetWidth;
    own.h = rider.offsetHeight;
    own.x = rider.offsetLeft + own.w / 2;
    own.y = rider.offsetTop + own.h * (1 - GROUND);
    const el = scene.sun;
    const middle = () => el.offsetTop + el.offsetHeight / 2;
    const horizon = g.h - g.kerb;
    el.style.width = "";
    sun.start = horizon - middle();
    sun.from = el.offsetWidth;
    sun.size = Math.min(0.26 * g.h, 0.42 * g.w);
    el.style.width = `${sun.size}px`; // its real size, so that it stays sharp
    sun.from /= sun.size;
    sun.y = middle();
    sun.high = (g.w < g.h ? 0.3 : 0.225) * g.h;
    sun.low = -0.35 * sun.size;
  };
  /** px to the metre on the pavement, where the gate stands */
  const k = () => g.m * depth(-1);
  /** where the middle of the gate comes to stand, px */
  const gateX = () => Math.max(8, 0.07 * g.w) + (GATE.w / 2) * k();
  /** and how far past it he stops, px: with room for the panel beside him, or at least for himself */
  const past = () => Math.max(2.4 * k(), Math.min(PAST * k(), g.w - gateX() - 1.35 * k() - (g.w > g.h ? 480 : 8)));
  /** px up from the foot of the road to where wheels stand: in a lane (0 to 2), or on the pavement (-1) */
  const ground = (y: number) => {
    if (y < 0) return mix(LANES[0] * g.road, g.road - 0.085 * g.kerb, -y);
    const i = Math.min(1, Math.floor(y));
    return g.road * (LANES[i] + (LANES[i + 1] - LANES[i]) * (y - i));
  };
  /** the same line on the screen, from its top */
  const line = (y: number) => g.h - ground(y);

  /* ---------- the game ---------- */
  type Phase = "in" | "count" | "go" | "finish" | "done" | "crash";
  let phase: Phase = "in";
  let t = 0; // s in this phase
  let tilt = 0; // 0: the ride's camera, 1: the game's
  let paused = false;
  let hold = 0; // s until it goes on after a pause
  let clock = 0; // s in all
  let jam: Jam;
  let passing = 1; // how fast he comes past the jam, m/s,
  let crawl = 1; // and how fast it gets on itself once the lights have changed
  let come = 0; // the way he had come when the jam was laid (again), 0 to 1
  let left = SUN_S; // s of sun
  let high = 1; // how high the sun stands, 1 to 0: it waits for a tight gap, but it never climbs again
  let gaps = 0;
  let metres = 0; // ridden,
  let scrolled = 0; // and gone by
  let speed = 0; // over the ground, m/s
  let lean = 0; // deg
  let dive = 0;
  let nudge = { at: -9, to: 0 }; // turned into someone's side
  let hit: Car | null = null; // whom he ran into
  let toLights = 0; // px
  let lane = 0; // the one he came out of the jam in
  let cam = 0; // px he has got ahead of his place in the picture, as it comes to a stand at the finish
  let crossed = false;
  let furthest = 0; // of all goes, 0 to 1
  let goes = 0; // after the first
  let was = { x: 0, y: 0 }; // where he stood in the ride

  /** the world goes by, and his wheels turn: metres of road */
  const scroll = (m: number) => {
    scrolled += m;
    stage!.move(m * k());
  };
  const roll = (m: number) => {
    metres += m;
    stage!.roll(m);
  };
  const travel = (m: number) => {
    scroll(m);
    roll(m);
  };

  /** the jam from here to the finish */
  const newJam = (from = 0) => {
    // what comes into the picture is a second and a half away, on any screen
    const v = Math.min(9.6, Math.max(5.6, g.ahead / 1.5));
    passing = v;
    crawl = TOP - v;
    come = from;
    jam = playJam({
      v,
      ahead: g.ahead,
      view: g.view,
      seconds: Math.max(4, RIDE_S * (1 - from)),
      tights: Math.round(TIGHTS * (1 - from)),
      kinds,
      ease: touch ? 0.07 : 0,
    });
  };
  /** the jam's own speed: it stands at the red light, and gets going with him */
  const flow = () => (phase === "go" ? crawl * smooth(clamp01(jam.t / 1.2)) : 0);
  const wayCome = () => (phase === "in" || phase === "count" ? come : phase === "finish" || phase === "done" ? 1 : come + (1 - come) * clamp01(jam.done));
  /** he can still do something about it (and it can be paused) */
  const playing = () => phase === "in" || phase === "count" || phase === "go";

  const setPhase = (p: Phase) => {
    phase = p;
    t = 0;
    dlg.dataset.phase = p;
  };
  const setLights = (state: "stop" | "go", count = "") => {
    scene.lights.dataset.lights = state;
    if (scene.count) scene.count.textContent = count;
  };
  const showCall = (words: string, ms = 0) => {
    call.textContent = words;
    call.hidden = false;
    call.classList.remove("is-new");
    void call.offsetWidth;
    call.classList.add("is-new");
    if (ms) later(() => call.textContent === words && (call.hidden = true), ms);
  };
  /** the ride's own look of someone parked, or riding */
  const pose = (parked: boolean, how = "ride") => {
    stage!.root.classList.toggle("is-idle", parked);
    stage!.root.dataset.pose = how;
  };

  /* ---------- the finish: he sprints for the line and brakes after it, and the camera stops before him ---------- */
  const run = { v: 1, line: 0, brake: 1, camera: 1, past: 0 };
  /** the line leans: where it lies in this lane, px from the middle of the gate */
  const lineAt = (y: number) => {
    const v = 100 * clamp01(1 - ground(y) / (0.91 * g.kerb + g.lift));
    return ((LINE.left(v) - LINE.left(0) - LINE.width(0) / 2) / LINE.w) * LINE.m * g.m;
  };
  const sprint = () => {
    lane = jam.rider.y;
    const before = (FRONT * g.m * depth(lane) - lineAt(lane)) / k(); // m to the gate as his wheel meets the line
    run.v = TOP * pace(1);
    run.line = (SPRINT - before) / run.v;
    run.past = before + past() / k();
    run.brake = (2 * run.past) / run.v;
    run.camera = (2 * (SPRINT - (gateX() - g.x) / k())) / run.v;
  };
  /** metres since he got out of the jam: his own, and the camera's */
  const ridden = (t: number) => run.v * Math.min(t, run.line) + run.past * (1 - (1 - clamp01((t - run.line) / run.brake)) ** 2);
  const filmed = (t: number) => run.v * Math.min(t, run.camera) * (1 - Math.min(t, run.camera) / (2 * run.camera));

  /* ---------- drawing ---------- */
  /** the crash: his back wheel goes up and comes down again (deg) */
  const tip = (t: number) => (t < 0.13 ? 24 * Math.sin((t / 0.26) * Math.PI) : t < 0.42 ? 24 * Math.cos(((t - 0.13) / 0.58) * Math.PI) : -5 * Math.exp(-9 * (t - 0.42)) * Math.sin(22 * (t - 0.42)));
  /** and how far a push has carried someone, 0 to 1 */
  const pushed = (t: number) => 1 - Math.exp(-7 * t);
  const drawRider = () => {
    const r = stage!.rider;
    const y = phase === "done" ? -1 : phase === "finish" ? mix(lane, -1, smooth(clamp01((t - run.line) / run.brake))) : jam.rider.y;
    const x = phase === "done" ? gateX() + past() : g.x + cam;
    const since = (clock - nudge.at) / 0.28;
    const wobble = since < 1 ? 0.13 * nudge.to * Math.sin(since * Math.PI) : 0;
    const e = smooth(tilt);
    const size = 1 + ((depth(y) * g.m * SCOOTER_W) / own.w - 1) * e;
    let px = was.x + (x - was.x) * e - own.x;
    let py = was.y + (line(y + wobble) + g.lift - was.y) * e - own.y - (1 - size) * own.h * GROUND + Math.sin(metres * 2.6) * Math.min(1, speed / 6) * 1.2;
    let turn = lean + dive;
    if (phase === "crash") {
      // over his front wheel, and back a little
      turn = tip(t);
      const [a, wx, wy] = [(turn * Math.PI) / 180, FRONT_WHEEL * own.w * size, -GROUND * own.h * size];
      px += wx - wx * Math.cos(a) + wy * Math.sin(a) - 0.22 * g.m * pushed(t);
      py += wy - wx * Math.sin(a) - wy * Math.cos(a);
    }
    r.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(2)}px,0) rotate(${turn.toFixed(2)}deg) scale(${size.toFixed(4)})`;
    r.style.zIndex = String(2 * Math.max(0, Math.round(y)) + 2);
    if (phase === "crash") scene.bang.style.transform = `translate3d(${(g.x + (FRONT + 0.55) * g.m * depth(y)).toFixed(1)}px,${(-ground(y) - 0.8 * g.m * depth(y)).toFixed(1)}px,0)`;
  };
  const drawCars = () => {
    const seen = new Set<string>();
    // on his way up to the lights, he is that much further back
    const me = jam.rider.x - (phase === "in" ? ((1 - smooth(tilt)) * toLights) / k() : 0);
    // (at the finish they are all behind him, and out of the picture)
    for (const c of phase === "finish" || phase === "done" ? [] : jam.cars) {
      const d = jam.tailOf(c) - me + (c === hit ? 0.5 * pushed(t) : 0);
      if (d > g.view / 0.9 + 3) break; // they stand in a row
      const y = jam.laneOf(c);
      const m = g.m * depth(y);
      const x = g.x + d * m;
      if (x > g.w + 40 || x + c.len * m < -40) continue;
      const v = drawn.get(c.id)!;
      seen.add(c.id);
      const s = depth(y) / depth(2); // laid out as large as in the near lane
      const foot = 0.11 * m; // the picture goes on a little below the wheels
      v.el.style.transform = `translate3d(${(x - v.tail * m).toFixed(1)}px,${(foot - ground(y)).toFixed(1)}px,0) scale(${s.toFixed(4)})`;
      const z = 2 * Math.round(y) + 1;
      if (z !== v.z) v.el.style.zIndex = String((v.z = z));
      if (!v.on) {
        v.on = true;
        v.el.style.visibility = "visible";
        v.el.dataset.lane = String(c.lane);
      }
      // stop and go, running back along the jam
      const brake = phase !== "go" || (c.trick === "stop" && c.at >= 0) || Math.cos(0.9 * jam.t + 0.35 * c.x + 2 * c.lane) < -0.35;
      if (brake !== v.braking) v.el.classList.toggle("is-braking", (v.braking = brake));
    }
    for (const [id, v] of drawn)
      if (v.on && !seen.has(id)) {
        v.on = false;
        v.el.style.visibility = "";
        v.say.classList.remove("is-up");
      }
  };
  const drawSky = () => {
    const e = smooth(tilt);
    const h = sun.low + (sun.high - sun.low) * high;
    const up = sun.start + (h - sun.start) * e;
    scene.sun.style.transform = `translate3d(0,${(g.h - g.kerb - up - sun.y).toFixed(1)}px,0) scale(${(sun.from + (1 - sun.from) * e).toFixed(4)})`;
    const night = smooth(clamp01((0.7 - high) / 0.85));
    scene.glow.style.opacity = e.toFixed(3);
    scene.dark.style.opacity = (0.94 * night).toFixed(3);
    scene.shade.style.opacity = (0.4 * night).toFixed(3);
  };
  const drawRoad = () => {
    const jolt = phase === "crash" ? 0.1 * g.m * Math.exp(-7 * t) * Math.sin(52 * t) : 0;
    scene.world.style.transform = `translate3d(0,${(jolt - g.lift * smooth(tilt)).toFixed(1)}px,0)`;
    scene.lines.forEach((el, i) => {
      el.style.opacity = tilt.toFixed(2);
      el.style.transform = `translate3d(${(-((scrolled * g.m * DASHES[i]) % DASH)).toFixed(1)}px,0,0)`;
    });
    // the gate stands by the road: it comes as fast as the road does, not as the jam
    const to = phase === "finish" ? SPRINT - ridden(t) : ((jam.end - jam.rider.x) / passing) * TOP + SPRINT;
    const gx = phase === "done" ? gateX() : g.x + cam + to * k();
    const inView = gx < g.w + 0.55 * GATE.w * k();
    scene.finish.style.visibility = inView ? "visible" : "";
    if (inView) scene.finish.style.transform = `translate3d(${(gx - (GATE.w / 2) * k()).toFixed(1)}px,0,0)`;
  };
  const drawHud = () => {
    const way = wayCome();
    text(hud.km, `${(KM * (1 - way)).toFixed(1)} km`);
    hud.fill.style.transform = `scaleX(${way.toFixed(4)})`;
    hud.dot.style.transform = `translateX(${(way * 100).toFixed(2)}%)`;
    const s = left < 0 ? Math.floor(-left) : Math.ceil(left);
    text(hud.left, `${left < 0 ? "+" : ""}${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
    hud.sun.classList.toggle("is-low", left < 10);
  };
  const draw = () => {
    drawRoad();
    drawSky();
    drawRider();
    drawCars();
    drawHud();
  };

  /** a word over the rider, rising and gone */
  const pop = (words: string) => {
    const el = document.createElement("b");
    el.className = "sj-pop";
    el.textContent = words;
    const y = jam.rider.y;
    el.style.left = `${Math.max(12, g.x + 0.15 * g.m).toFixed(0)}px`;
    el.style.top = `${(line(y) - 2.15 * g.m * depth(y)).toFixed(0)}px`;
    el.addEventListener("animationend", () => el.remove());
    pops.append(el);
  };
  /** and one from a vehicle, which takes it along */
  const speak = (c: Car, words: string, ms = 1100) => {
    const v = drawn.get(c.id);
    if (!v?.on) return;
    v.say.textContent = words;
    v.say.classList.add("is-up");
    later(() => v.say.classList.remove("is-up"), ms);
  };

  /** paper from both ends of the gate */
  const confetti = () => {
    const colors = ["#ffc47a", "#ff8a5c", "#a8f0dc", "#fff4e6", "#ff7fb0", "#c3b4ff"];
    const x = g.x + cam + (SPRINT - ridden(t)) * k();
    for (let i = 0; i < 40; i++) {
      const el = document.createElement("i");
      el.className = "sj-bit";
      const side = i % 2 ? 1 : -1;
      const far = 0.3 + Math.random();
      el.style.cssText = `left:${(x + side * 0.4 * GATE.w * k()).toFixed(0)}px;top:${(line(-1) - GATE.h * k()).toFixed(0)}px;background:${colors[i % 6]};--x:${(-side * far * 4.5 * k()).toFixed(0)}px;--up:${(-(0.6 + Math.random()) * 1.6 * k()).toFixed(0)}px;--fall:${((3 + 2.5 * Math.random()) * k()).toFixed(0)}px;--r:${(side * (300 + 500 * Math.random())).toFixed(0)}deg;animation-delay:${(Math.random() * 160).toFixed(0)}ms`;
      el.addEventListener("animationend", () => el.remove());
      pops.append(el);
    }
  };

  /* ---------- the race, step by step ---------- */
  const on = (e: JamEvent) => {
    if (e.type === "selap") {
      gaps++;
      left += GIFT_S;
      pop(`Selap! +${GIFT_S} s`);
      hud.sun.classList.remove("is-gift");
      void hud.sun.offsetWidth;
      hud.sun.classList.add("is-gift");
    } else if (e.type === "honk") {
      nudge = { at: clock, to: Math.sign(e.car.lane - jam.rider.lane) || 1 };
      speak(e.car, "TIN TIN!");
    } else if (e.type === "trick" && e.car.trick === "stop") speak(e.car, "Kiri, Bang!");
    else if (e.type === "crash") crash(e.car);
    else if (e.type === "out") {
      hint.hidden = true;
      sprint();
      setPhase("finish");
    }
  };
  const frame = (ms: number): boolean => {
    if (paused || !stage) return false;
    const dt = Math.min(0.05, ms / 1000);
    if (hold > 0) {
      hold -= dt;
      if (hold <= 0) call.hidden = true;
      return false;
    }
    clock += dt;
    t += dt;
    if (phase === "in") {
      // the camera tips down, and he rolls up to the line
      const p = clamp01(t / TILT_S);
      const m = ((smooth(p) - smooth(tilt)) * toLights) / k();
      tilt = p;
      if (m > 0) travel(m);
      if (p >= 1) setPhase("count");
    }
    if (phase === "count") {
      const n = 3 - Math.floor(t / (goes ? 0.45 : COUNT_S)); // sooner, the next time
      if (n < 1) {
        setPhase("go");
        setLights("go");
        showCall("Gas!", 750);
        say("Go.");
        pose(false);
        stage.root.classList.add("is-revving");
        later(() => stage?.root.classList.remove("is-revving"), 900);
      } else if (call.hidden || call.textContent !== String(n)) {
        setLights("stop", String(n));
        showCall(String(n));
      }
    }
    if (phase === "go") {
      const p = pace(wayCome());
      for (let rest = dt * p; rest > 1e-6 && playing(); rest -= 1 / 120) for (const e of jam.step(Math.min(rest, 1 / 120))) on(e);
      left -= dt;
      const r = jam.rider;
      speed = playing() ? (r.u + flow()) * p : 0;
      travel(speed * dt);
      const turning = r.change < 1 ? Math.sin(r.change * Math.PI) * (r.lane - r.from) : 0;
      lean += (turning * 6.5 - lean) * Math.min(1, dt * 18);
      if (t > 4.5) hint.hidden = true;
    } else if (phase === "finish") {
      const m = ridden(t) - ridden(t - dt);
      roll(m);
      scroll(filmed(t) - filmed(t - dt));
      cam = (ridden(t) - filmed(t)) * k();
      speed = m / dt;
      lean -= lean * Math.min(1, dt * 10);
      dive += ((crossed && speed > 1 ? 2.4 : 0) - dive) * Math.min(1, dt * 12);
      if (!crossed) {
        left -= dt;
        if (t >= run.line) cross();
      } else if (t > run.line + run.brake) arrive();
    } else {
      speed = 0;
      lean -= lean * Math.min(1, dt * 10);
      dive -= dive * Math.min(1, dt * 10);
    }
    high = Math.max(-0.3, Math.min(high, left / SUN_S));
    draw();
    return true;
  };

  const tenths = (s: number) => `${Math.abs(s).toFixed(1)} s`;
  const bestWords = (best: number) => (best < 0 ? `-${tenths(best)}` : tenths(best));
  const plural = (n: number) => `${n} tight gap${n === 1 ? "" : "s"}`;
  /** the panel at the end of a go: what they call you, how it went, and three figures */
  const show = (rank: string, title: string, note: string, figures: [string, string][], again: string, aloud: string) => {
    $("rank").textContent = rank;
    $("title").textContent = title;
    $("note").textContent = note;
    figures.forEach(([name, value], i) => {
      const [dt, dd] = $("figures").children[i].children;
      dt.textContent = name;
      dd.textContent = value;
    });
    const btn = result.querySelector<HTMLElement>("[data-sj-again]")!;
    btn.textContent = again;
    result.classList.toggle("is-crash", phase === "crash");
    $("share").hidden = phase === "crash";
    result.hidden = false;
    say(aloud);
    btn.focus({ preventScroll: true });
  };

  /** into the back of someone */
  const crash = (car: Car) => {
    hit = car;
    const way = wayCome();
    furthest = Math.max(furthest, way);
    setPhase("crash");
    hint.hidden = call.hidden = true;
    const [who, words] = HIT[car.id as VehicleKind];
    speak(car, words, 60000);
    scene.bang.classList.add("is-on");
    later(() => pose(true, "ouch"), 480);
    const km = (KM * way).toFixed(1);
    const togo = (KM * (1 - way)).toFixed(1);
    const best = bestLeft();
    later(
      () =>
        show(
          "Gubrak!",
          `You hit ${who}.`,
          `${togo} km to go. Nobody hurt, one bumper bent.`,
          [["Ridden", `${km} km`], ["Tight gaps", String(gaps)], best === null ? ["Furthest", `${(KM * furthest).toFixed(1)} km`] : ["Your best", bestWords(best)]],
          "Retry",
          `You hit ${who}, ${togo} km before the finish. Retry?`,
        ),
      1250,
    );
  };

  /** over the line: the clock stops */
  const cross = () => {
    crossed = true;
    scene.finish.classList.add("is-on");
    showCall("Finish!", 1700);
    confetti();
  };
  const arrive = () => {
    setPhase("done");
    pose(true, "fist");
    const final = Math.round(left * 10) / 10;
    const best = keepLeft(final);
    const [, rank, words] = RANKS.find(([from]) => final >= from)!;
    result.dataset.text = `I raced the sunset through Jakarta's rush hour and finished ${sunsetWords(final)}. Can you ${final < 0 ? "make it before dark" : "beat that"}?`;
    later(
      () =>
        show(
          rank,
          final < 0 ? "Finished after dark." : "Finished before dark!",
          words,
          [[final < 0 ? "After sunset" : "Sun left", tenths(final)], ["Tight gaps", String(gaps)], ["Your best", bestWords(best)]],
          "Play again",
          `Finished ${sunsetWords(final)}, with ${plural(gaps)}. Best: ${best < 0 ? `${seconds(best)} after sunset` : `${seconds(best)} of sun left`}.`,
        ),
      1000,
    );
  };

  /** at the lights, ready for another go */
  const reset = () => {
    timers.forEach((id) => clearTimeout(id));
    timers.clear();
    for (const el of [pausedBox, result, call]) el.hidden = true;
    pops.replaceChildren();
    left = SUN_S;
    high = tilt = 1;
    gaps = metres = scrolled = speed = lean = dive = hold = cam = 0;
    paused = crossed = false;
    hit = null;
    goes++;
    stage!.root.classList.toggle("is-paused", wasPaused);
    stage!.root.classList.remove("is-revving");
    stage!.rewind();
    scene.finish.classList.remove("is-on");
    scene.bang.classList.remove("is-on");
    pose(true, "start");
    setLights("stop", "3");
    newJam();
    hint.hidden = false;
    setPhase("count");
    draw();
    play.focus({ preventScroll: true });
  };

  const setPaused = (p: boolean) => {
    if (p === paused || !stage || !playing()) return;
    paused = p;
    pausedBox.hidden = !p;
    stage.root.classList.toggle("is-paused", p || wasPaused);
    if (p) {
      call.hidden = true;
      say("Paused.");
      $("resume").focus({ preventScroll: true });
      return;
    }
    say("");
    play.focus({ preventScroll: true });
    if (phase === "go") {
      hold = 0.7;
      showCall("Siap?");
    }
  };

  /** a blink of dusk, so that nobody sees the scene jump */
  const dipped = (fn: () => void) => {
    if (dip.classList.contains("is-on")) return;
    dip.classList.add("is-on");
    window.setTimeout(() => {
      if (over) return;
      fn();
      requestAnimationFrame(() => dip.classList.remove("is-on"));
    }, 240);
  };
  const leave = () =>
    dipped(() => {
      tidy();
      window.setTimeout(close, 230);
    });
  /** the scene as the ride had it */
  const tidy = () => {
    if (over) return;
    over = true;
    ac.abort();
    timers.forEach((id) => clearTimeout(id));
    html.classList.remove("is-senja");
    for (const el of [pausedBox, result, call, hint]) el.hidden = true;
    pops.replaceChildren();
    dlg.dataset.phase = "over";
    free();
    if (!stage) return;
    const { root, world, rider } = stage;
    added.forEach((el) => el.remove());
    world.style.transform = rider.style.zIndex = scene.sun.style.transform = scene.sun.style.width = "";
    world.style.removeProperty("--sj-m");
    dlg.style.removeProperty("--sj-room");
    setLights("go");
    root.classList.toggle("is-paused", wasPaused);
    root.classList.remove("is-revving");
    stage.give();
  };

  /* ---------- controls ---------- */
  const press = (d: 1 | -1) => {
    if (phase === "go" && !paused && hold <= 0) jam.press(d);
  };
  const listen = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void) =>
    el.addEventListener(type, fn, { signal: ac.signal, passive: false });
  const KEYS: Record<string, 1 | -1> = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 };
  listen(dlg, "keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) {
      if (paused || !result.hidden) return; // a panel may have to scroll
      e.preventDefault();
      if (!e.repeat) press(KEYS[e.code]);
    } else if (e.code === "Escape") {
      e.preventDefault();
      if (!result.hidden) leave();
      else setPaused(!paused);
    } else if (e.code === "KeyR" && !result.hidden) {
      e.preventDefault();
      dipped(reset);
    } else if (e.code === "KeyP" || (e.code === "Space" && !(e.target as Element).closest("button"))) {
      e.preventDefault();
      if (!e.repeat) setPaused(!paused);
    }
  });
  // a phone's back gesture asks the dialog to close
  dlg.addEventListener(
    "cancel",
    (e) => {
      e.preventDefault();
      if (paused || !result.hidden) leave();
      else setPaused(true);
    },
    { signal: ac.signal },
  );
  // the wheel: a lane for each push. A trackpad goes on by itself for a while after one.
  let turned = 0;
  let lastWheel = 0;
  let lastPush = 0;
  let fired = false;
  listen(dlg, "wheel", (e) => {
    if ((e.target as Element).closest(".sj-panel")) return;
    e.preventDefault();
    const push = e.deltaY * (e.deltaMode === 1 ? 30 : 1);
    const pause = e.timeStamp - lastWheel;
    // the notches of a mouse wheel are all alike; what a trackpad sends goes up and down
    const notch = Math.abs(push) >= 90 && Math.abs(push) === lastPush && pause > 30;
    if (notch || pause > 110 || push * turned < 0 || Math.abs(push) > lastPush * 1.7 + 12) {
      turned = 0;
      fired = false;
    }
    lastWheel = e.timeStamp;
    lastPush = Math.abs(push);
    turned += push;
    if (fired || Math.abs(turned) <= 24) return;
    fired = true;
    press(turned > 0 ? 1 : -1);
  });
  // a finger or the mouse: a swipe is one lane (go on, and it is two), a tap goes to that lane
  let finger: { id: number; y: number; at: number; swiped: boolean } | null = null;
  listen(play, "pointerdown", (e) => {
    if (e.button) return;
    finger = { id: e.pointerId, y: e.clientY, at: e.timeStamp, swiped: false };
    play.setPointerCapture(e.pointerId);
  });
  listen(play, "pointermove", (e) => {
    if (finger?.id !== e.pointerId) return;
    const d = e.clientY - finger.y;
    if (Math.abs(d) < (finger.swiped ? 56 : 20)) return;
    finger.y = e.clientY;
    finger.swiped = true;
    press(d > 0 ? 1 : -1);
  });
  listen(play, "pointerup", (e) => {
    const f = finger;
    finger = null;
    if (f?.id !== e.pointerId || f.swiped || e.timeStamp - f.at > 500 || phase !== "go") return;
    // over the road: one lane up; on it: the lane whose riders are nearest
    const now = jam.rider.lane;
    const away = [0, 1, 2].map((l) => Math.abs(line(l) - 0.8 * g.m * depth(l) - e.clientY));
    const to = e.clientY < g.h - g.road - 0.6 * g.m ? Math.max(0, now - 1) : away.indexOf(Math.min(...away));
    for (let l = now; l !== to; l += Math.sign(to - l)) press(Math.sign(to - now) as 1 | -1);
  });
  listen(play, "pointercancel", () => (finger = null));
  listen(dlg, "click", (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!btn) return;
    if (btn.matches("[data-sj-pause]")) setPaused(!paused);
    else if (btn.matches("[data-sj-resume]")) setPaused(false);
    else if (btn.matches("[data-sj-again]")) dipped(reset);
    else if (btn.matches("[data-sj-leave]")) leave();
    else if (btn.matches("[data-sj-share]")) share(btn, result.dataset.text ?? "", `${location.origin}/#kejar-senja`, say);
  });
  document.addEventListener("visibilitychange", () => document.hidden && setPaused(true), { signal: ac.signal });
  window.addEventListener("blur", () => setPaused(true), { signal: ac.signal });

  /* ---------- off we go ---------- */
  html.classList.add("is-senja");
  delete dlg.dataset.phase;
  play.focus({ preventScroll: true });
  drawHud();
  borrow({
    frame,
    resize() {
      if (!stage || over) return;
      const before = g.view;
      measure();
      stage.move(0); // the scenery, in its new size
      // another size, another road: the rest of the jam laid out for it, and a moment to look at it
      if (Math.abs(g.view / before - 1) > 0.02 && playing()) {
        newJam(wayCome());
        if (phase === "go") setPaused(true);
      }
      draw();
    },
  }).then(
    (s) => {
      if (over) return s.give();
      stage = s;
      wasPaused = s.root.classList.contains("is-paused");
      scene = build(s);
      measure();
      was = { x: own.x + s.riderX, y: own.y };
      toLights = s.left;
      newJam();
      pose(true, "start");
      setLights("stop", "3");
      hint.hidden = false;
      say(`Get ready. ${touch ? "Swipe up or down" : "Arrow up and arrow down"} to change lanes.`);
      setPhase("in");
      draw();
    },
    () => leave(),
  );
  return tidy;
}
