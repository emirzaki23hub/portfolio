/**
 * Night ride engine: a continuous ride on an endless road, with the chapters
 * running like a teleprompter above the road.
 *
 * Scroll maps linearly to `s`, the position in stops, so the scooter always
 * moves with the scroll (no stops, no snapping). From `s`:
 *  - the chapter track scrolls through the reading window, never faded out,
 *    placed so chapter k is at the top of the window when s = k,
 *  - scroll back up and the scooter makes a real U-turn: it rides on, swings
 *    round toward the camera leaning into the turn (the front view shows, the
 *    headlight glares at you), and settles on the right of the screen facing
 *    the other way; stops, scenery and traffic stay put in the world and only
 *    move with the scroll,
 *  - past the last stop the rider hits the gas, pops a little wheelie, says
 *    goodbye and rides off the screen (and comes back if you scroll up),
 *  - wheels, speedometer and odometer follow distance and speed,
 *  - the ride moves only when you scroll: left alone, it stands still where
 *    you left it, with the engine idling (traffic keeps going past),
 *  - scrolling has a top speed (MAX_STOPS), so captions stay readable: the ride
 *    follows the scroll position at that speed, and what a hard flick had left
 *    is dropped once the scrolling stops. The page itself scrolls natively,
 *    and the timeline and the keyboard are not limited, so nobody has to sit
 *    through the ride to get somewhere. The scroll position is brought along
 *    only now and then (sync), as scrolling the page every frame is slow in
 *    Safari and gets in the way of a finger,
 *  - when nothing moves (paused, or a finger holds the page) the engine idles,
 *  - the URL follows the ride (/#bengkel), so a reload, a shared link or Back
 *    from a case study comes back to the same stop,
 *  - the game at the last stop is played in the same scene: it borrows it
 *    (borrowStage), moves the world and the rider itself, and gives them back.
 * No JS / reduced motion: CSS shows the chapters as a normal page instead.
 */

import { whenQuiet } from "./quiet";
import { leftThisVisit, seconds, sunsetWords } from "./senjaTime";
import { share } from "./share";
import { frameClock, getLenis, scrollToEl, setScrollResolver } from "./smooth";
import { brakes, flowAt, jakartaHour, layTraffic, sendTraffic, travelled, type Vehicle } from "./traffic";
import { BAND, SPAN, STATION_W, TRAIN } from "../lib/cityGeo";

type Cleanup = () => void;

const KM_PER_STOP = 1.7;

/** What the rider does while parked at each kind of stop (see Scooter.astro). */
const POSE: Record<string, string> = { intro: "start", edu: "grad", job: "ride", projects: "point", garage: "wrench", panggung: "fist", park: "wave", senja: "start" };

const pad = (n: number) => String(n).padStart(2, "0");
const TURN_MS = 1900;
const WHEEL_R = 32; // in the scooter's 360-wide viewBox (Scooter.astro)
const SCOOTER_M = 2.474; // which is this wide, m
/** Below this |cos(heading)| the front view replaces the side view (about 66°,
 * where the squashed side view is as wide as the front view). */
const FRONT_COS = 0.41;
const EXIT_MS = 1800; // rev, wheelie, gone
const BACK_MS = 1300;
const REV_MS = 320;
const MAX_STOPS = 0.7; // top speed by wheel or finger, in stops per second
/** The speed limit on the sign at the start (Stop.astro): the top speed reads as this on
 * the speedometer, and the rider keeps to it, even riding off at the end. */
const LIMIT_KMH = 40;
/** How closely the ride follows: a wheel gets a soft glide, a finger wants it at once. */
const GLIDE = { pull: 8, settle: 0.06 };
const GRIP = { pull: 16, settle: 0.03 };
/** After the last scroll input, a capped ride rolls on this long to catch up, then drops the rest. */
const COAST_MS = 700;
/** The city row's trains (Scene.astro): 80 km/h, 3 s to get there, a wait at each end. */
const TRAIN_V = 222; // units (10 to the metre) per second
const TRAIN_ACC = 3;
const TRAIN_DWELL = 5;
/** Stopped at a stop this long, and its building lights up (Nyalakan Jakarta). */
const LIGHT_MS = 900;
const LIT_KEY = "ez-lit";
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Who has the scene on loan. */
export interface Guest {
  /** every frame; says whether the world goes on (the trains wait while a game is paused) */
  frame(ms: number): boolean;
  /** the window has another size */
  resize(): void;
}
/** The scene, on loan to the game at the last stop (senja.ts). */
export interface Stage {
  root: HTMLElement;
  /** everything in the scene, the road included, in one box as large as the screen */
  world: HTMLElement;
  rider: HTMLElement;
  /** where the rider stands as the game takes over: px from his place at a stop */
  riderX: number;
  /** how far it still is to the stop, px on the pavement */
  left: number;
  /** the world goes by: px on the pavement */
  move(px: number): void;
  /** back to the stop, for another go */
  rewind(): void;
  /** the wheels turn: metres of road */
  roll(metres: number): void;
  /** the scene goes back to the ride, which stands at the stop */
  give(): void;
}
let lend: ((guest: Guest) => Promise<Stage>) | null = null;
/** The scene for a game; the ride stands still until it gives it back. */
export const borrowStage = (guest: Guest): Promise<Stage> => (lend ? lend(guest) : Promise.reject(new Error("no ride here")));

interface Layer {
  el: HTMLElement;
  factor: number;
  period: number;
  tile?: [number, number];
  fixed?: number;
}

export function initRide(): Cleanup {
  const root = document.querySelector<HTMLElement>("[data-ride]");
  if (!root) return () => {};

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.toggle("is-static", reduce);
  root.classList.toggle("is-live", !reduce);

  const chapters = [...root.querySelectorAll<HTMLElement>("[data-chapter]")];
  const kinds = chapters.map((c) => c.dataset.kind ?? "job");
  let cars: Vehicle[] = []; // the traffic, once its drawings are here
  const n = chapters.length;
  const layers: Layer[] = [...root.querySelectorAll<HTMLElement>("[data-layer]")].map((el) => ({
    el,
    factor: Number(el.dataset.layer),
    period: 0,
    tile: el.dataset.tile?.split(" ").map(Number) as [number, number] | undefined,
    fixed: el.dataset.period ? Number(el.dataset.period) : undefined,
  }));
  const track = root.querySelector<HTMLElement>("[data-track]");
  const readWindow = track?.parentElement;
  const exitProbe = root.querySelector<HTMLElement>("[data-ride-exit]");
  let tops: number[] = [];
  const signs = [...root.querySelectorAll<HTMLElement>("[data-sign]")];
  const wheels = [...root.querySelectorAll<SVGGElement>("[data-wheel]")];
  const scooter = root.querySelector<HTMLElement>("[data-scooter-wrap]");
  const hud = document.querySelector<HTMLElement>("[data-hud]");
  const header = document.querySelector<HTMLElement>("[data-header]");
  const menuBtn = header?.querySelector<HTMLElement>("[data-menu-toggle]");
  const needle = hud?.querySelector<SVGGElement>("[data-speed-needle]");
  const odo = hud?.querySelector<SVGTextElement>("[data-odo]");
  const tlFill = hud?.querySelector<HTMLElement>("[data-tl-fill]");
  const tlDot = hud?.querySelector<HTMLElement>("[data-tl-dot]");
  const tlTrack = tlDot?.parentElement;
  const tlLinks = [...(hud?.querySelectorAll<HTMLAnchorElement>("[data-tl-link]") ?? [])];
  const miniCount = hud?.querySelector<HTMLElement>("[data-mini-count]");
  const miniLabel = hud?.querySelector<HTMLElement>("[data-mini-label]");
  const trip = document.querySelector<HTMLElement>("[data-trip]");
  const era = root.querySelector<HTMLElement>("[data-era]");
  const pieces = [...(era?.querySelectorAll<HTMLElement>("[data-era-piece]") ?? [])];
  const trains = [...(era?.querySelectorAll<HTMLElement>("[data-train]") ?? [])];
  // the city's buildings in the HUD and on the trip card, lit with the city
  const glyphs = [...document.querySelectorAll<HTMLElement>("[data-city-glyph]")];
  const litCounts = [...document.querySelectorAll<HTMLElement>("[data-lit-count]")];

  /* ---------- geometry ---------- */
  let rideTop = 0;
  let seg = 1; // px of scroll per stop
  let rideEnd = 0;
  let signX = 0.4;
  let scLeft = 0; // scooter's resting x and width, for the U-turn slide
  let scW = 1;
  let exitLen = 0; // extra scroll after the last stop, where the rider rides off
  let winH = 1; // reading window height (header tucked away)
  let headH = 0; // header height, and how much of it the text makes room for now
  let headNow = 0;
  let headMid = 0; // on its way there, so that the text slides off and stops softly
  // sizes read once, not every frame: reading them after a write costs a layout
  let vw = innerWidth;
  let vh = innerHeight;
  let tlW = 0;
  let tail = 0; // px of the last chapter that do not fit the window
  // the city row: where it starts (in widths of the screen), and how far it moves between two stops
  let eraX = 0.33;
  let eraF = 0.5;
  let eraP = 1;
  let unit = 1; // px per unit of its drawings
  let pieceExt: [number, number][] = []; // each piece's drawings, from its left edge (px)
  let lineFrom = 0; // the trains wait here at the station, and turn back lineLen px further on
  let lineLen = 0;
  let prof = { acc: 0, ta: 0, vt: 0, run: 0, cycle: 1 };
  // the grown city (the last pieces) over and over, for the game: from this piece on, and how long it is
  const grown = Math.max(0, pieces.findIndex((p) => p.dataset.era === "grown"));
  let loop = 1;

  /**
   * Lay out the city row for this size: rails stand on their piers, whatever the
   * width of the screen (a piece is a share of its width, a span a share of its
   * height), and run on unbroken from piece to piece.
   */
  const measureEra = () => {
    if (!era || reduce) return;
    const cs = getComputedStyle(era);
    eraF = parseFloat(cs.getPropertyValue("--era-f")) || 0.5;
    eraX = parseFloat(cs.getPropertyValue("--era-x")) || 0;
    eraP = eraF * vw;
    unit = era.offsetHeight / BAND;
    const span = SPAN * unit;
    const edge = (x: number) => Math.round(x / span) * span; // halfway between two piers
    const pier = (x: number) => (Math.floor(x / span) + 0.5) * span;
    const px = (v: number) => `${v.toFixed(1)}px`;
    lineLen = 0;
    pieces.forEach((el, k) => {
      const x0 = k * eraP;
      // under construction: the finished deck ends on a pier, the gantry stands on it and the pier before
      const building = el.dataset.deckEnd !== undefined;
      const end = building ? pier(x0 + Number(el.dataset.deckEnd) * eraP) : 0;
      for (const r of el.querySelectorAll<HTMLElement>("[data-rail]")) {
        const kind = r.dataset.rail;
        if (kind === "launcher") {
          r.style.left = px(end - x0); // its CSS shifts it back by where its leg is
          continue;
        }
        let a = edge(x0);
        let b = edge(x0 + eraP);
        if (kind === "station") {
          a = edge(x0 + Number(r.dataset.at) * eraP);
          r.style.left = px(a - x0);
          lineFrom = a + ((STATION_W - TRAIN.w) / 2) * unit;
          lineLen = pieces.length * eraP - lineFrom;
          continue;
        }
        if (kind === "raw") [a, b] = [Math.min(a, end - 2.5 * span), end - 1.5 * span];
        else if (kind === "piers" && building) a = end - 1.5 * span;
        else if (kind === "deck" && building) a = end;
        r.style.left = px(a - x0);
        r.style.width = px(Math.max(0, b - a));
        r.style.backgroundPositionX = px(-(((a % span) + span) % span));
      }
    });
    // to the pier, so that the rails meet
    loop = Math.max(vw, edge(pieces.length * eraP) - edge(grown * eraP));
    era.classList.add("is-laid");
    // what each piece's drawings cover, to leave out the pieces off the screen (one layout, read after all the writes)
    pieceExt = pieces.map((el) => {
      const box = el.getBoundingClientRect();
      let lo = 0;
      let hi = eraP;
      for (const c of el.children) {
        const r = c.getBoundingClientRect();
        if (r.width) [lo, hi] = [Math.min(lo, r.left - box.left), Math.max(hi, r.right - box.left)];
      }
      return [lo, hi];
    });
    // the trains' run: speeding up, at speed, slowing down to the far end
    const v = TRAIN_V * unit;
    const acc = v / TRAIN_ACC;
    const ta = Math.min(TRAIN_ACC, Math.sqrt(Math.max(0, lineLen) / acc));
    const vt = acc * ta;
    const run = 2 * ta + Math.max(0, lineLen - acc * ta * ta) / Math.max(1, vt);
    prof = { acc, ta, vt, run, cycle: 2 * (TRAIN_DWELL + run) };
  };

  let ready = false;
  const measure = () => {
    const at = (pos - rideTop) / seg; // a new size moves the stops, not the rider
    vw = innerWidth;
    vh = innerHeight;
    tlW = tlTrack?.offsetWidth ?? 0;
    headH = header?.offsetHeight ?? 0;
    if (!tucked) headNow = headMid = headH;
    rideTop = root.getBoundingClientRect().top + scrollY;
    exitLen = exitProbe?.offsetHeight ?? 0;
    const range = Math.max(1, root.offsetHeight - vh - exitLen);
    seg = range / Math.max(1, n - 1);
    rideEnd = rideTop + root.offsetHeight;
    for (const l of layers) {
      l.period = l.fixed ?? (l.tile ? (l.tile[0] * l.el.offsetHeight) / l.tile[1] : vw);
      l.el.style.width = `${Math.ceil(vw + l.period + 2)}px`;
      l.el.style.setProperty("--period", `${l.period}px`);
    }
    tops = chapters.map((c) => c.offsetTop);
    // the window bottom stays put when the header tucks away, its top moves up
    winH = readWindow ? readWindow.offsetTop + readWindow.clientHeight : innerHeight * 0.5;
    const last = chapters[n - 1];
    const inner = last?.firstElementChild as HTMLElement | null;
    tail = inner ? Math.max(0, parseFloat(getComputedStyle(last).paddingTop) + inner.offsetHeight - winH * 0.88) : 0;
    signX = parseFloat(getComputedStyle(signs[0] ?? root).getPropertyValue("--sign-x")) || 0.4;
    if (scooter) {
      scLeft = scooter.offsetLeft;
      scW = scooter.offsetWidth;
    }
    measureEra();
    layTraffic(cars, vw);
    if (guest) return guest.resize();
    if (!ready || reduce) return;
    pos = rideTop + at * seg;
    lastS = stopsAt(pos);
    lastRaw = Math.max(0, at);
    if (Math.abs(scrollY - pos) > vh * 0.5) sync();
  };

  /** Scroll position (px) where the rider is level with a stop's sign. */
  const stopY = (k: number) => rideTop + k * seg;

  /** Position in stops for a scroll position. */
  const stopsAt = (y: number) => {
    if (reduce) {
      let k = 0;
      chapters.forEach((c, i) => {
        if (c.getBoundingClientRect().top + scrollY <= y + innerHeight * 0.4) k = i;
      });
      return k;
    }
    return Math.min(n - 1, Math.max(0, (y - rideTop) / seg));
  };

  /* ---------- state ---------- */
  let s = 0;
  let at = 0; // where the scene is: at s, and further on while a game has it
  let guest: Guest | null = null;
  let lastS = 0;
  let lastRaw = 0; // unclamped position in stops, for the scroll direction
  let lastT = performance.now();
  let dist = 0; // total stops travelled, always increasing
  let want = 1; // where the scroll is heading: 1 = later stops (right), -1 = back
  let pend = 0; // backwards travel so far, before committing to a U-turn
  let facing = 1; // where the scooter faces (or is turning to face)
  let turn: { to: number; t0: number; dust: boolean } | null = null;
  let heading = 0; // 0 = riding right, PI = riding left, PI/2 = toward the camera
  let scX = 0; // scooter offset from its resting place, px
  let scZ = 0; // dip toward the camera, px
  let lean = 0; // deg, front view only
  let pathPx = 0; // distance ridden on screen during turns (spins the wheels)
  let lastScX = 0;
  let lastScZ = 0;
  let exit: { mode: "leave" | "back"; t0: number; from: number } | null = null;
  let gone = false; // rode off the screen at the end of the ride
  let exitX = 0; // extra x while riding off / back, px
  let wheelie = 0; // deg
  const sides = [...(scooter?.querySelectorAll<SVGElement>(":scope > :is(.scooter, .scooter-beam)") ?? [])];
  const frontView = scooter?.querySelector<SVGElement>(":scope > .scooter-front");
  const shown = chapters.map(() => false); // captions popped in (.is-in)
  let tucked = false; // header slid away while riding on
  let speed = 0;
  let pos = 0; // where the ride is, px: at most a moment behind scrollY
  let active = -1;
  let frame = 0;
  let idle = false;
  // for the trip summary at the end: since when they ride
  let rideStart = 0;
  let dist0 = 0; // the odometer when the page opened (a link can land on any stop)
  let tripTimer = 0;
  let revTimer = 0;

  let urlTimer = 0;
  const syncUrl = () => {
    const hash = active > 0 ? `#${chapters[active].id}` : "";
    if (hash === location.hash) return;
    try {
      history.replaceState(history.state, "", location.pathname + location.search + hash);
    } catch {} // Safari limits how often the URL may change
  };

  const setActive = (k: number) => {
    if (k === active) return;
    active = k;
    clearTimeout(urlTimer);
    urlTimer = window.setTimeout(syncUrl, 400); // once settled, not for every stop passed
    root.dataset.pose = POSE[kinds[k]] ?? "ride";
    tlLinks.forEach((a, i) => (i === k ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current")));
    if (miniCount) miniCount.textContent = `${pad(k + 1)} / ${pad(n)}`;
    if (miniLabel) miniLabel.textContent = tlLinks[k]?.querySelector("span:last-child")?.textContent ?? "";
  };

  // Stops are fixed in the world: they only move with the scroll, never with
  // the U-turn (the scooter swaps sides instead, so the stop stays in front).
  const placeSigns = () => {
    signs.forEach((el, k) => {
      const u = k - at; // where the stop really is, in stops from the rider
      const visible = u > -signX - 0.9 && u < 1.05 - signX;
      el.style.visibility = visible ? "" : "hidden";
      el.classList.toggle("is-here", Math.abs(u) < 0.45);
      if (visible) el.style.transform = `translate3d(${((signX + u) * vw).toFixed(1)}px,0,0)`;
    });
  };

  // The city row moves like the stops, slower: a piece per stop, in front of the mid blocks.
  let ahead = 0; // how far off the screen a piece's drawings load, in screens: none until the page has settled
  const placeEra = () => {
    pieces.forEach((el, k) => {
      let x = (eraX + (k - at) * eraF) * vw;
      const [lo, hi] = pieceExt[k] ?? [0, eraP];
      // past the last stop the grown city goes on and on: a piece that has gone by comes again
      if (at > s && k >= grown && x + hi < -8) x += Math.ceil((-8 - hi - x) / loop) * loop;
      const on = (by: number) => x + hi > -8 - by && x + lo < vw + 8 + by;
      if (on(ahead * vw)) el.classList.add("is-near");
      const near = on(0);
      el.style.visibility = near ? "" : "hidden";
      if (near) el.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    });
  };

  /** Where a train is along the line (px from the station) after t seconds of running. */
  const shuttle = (t: number) => {
    const { acc, ta, vt, run, cycle } = prof;
    const along = (u: number) => (u < ta ? 0.5 * acc * u * u : u < run - ta ? 0.5 * acc * ta * ta + vt * (u - ta) : lineLen - 0.5 * acc * (run - u) ** 2);
    let u = (((t % cycle) + cycle) % cycle) - TRAIN_DWELL; // waiting at the station
    if (u < 0) return 0;
    if (u < run) return along(u);
    u -= run + TRAIN_DWELL; // waiting at the far end, out of sight
    return u < 0 ? lineLen : lineLen - along(u);
  };
  let cityT = 0; // seconds the trains and the traffic have run: they wait while motion is paused
  /** a game has the scene: the trains keep the way they were going, on the line that goes on and on */
  let through: { from: number; v: number }[] | null = null;
  let throughT = 0;
  const trainAt = (i: number) => shuttle(cityT + (i * prof.cycle) / trains.length); // spread out over the timetable
  const placeTrains = () => {
    if (lineLen <= 0) return;
    trains.forEach((el, i) => {
      let x = eraX * vw + lineFrom - at * eraP;
      if (through) {
        const w = TRAIN.w * unit + 8;
        x += through[i].from + through[i].v * (cityT - throughT);
        x = ((((x + w) % loop) + loop) % loop) - w;
      } else x += trainAt(i);
      const on = x > -TRAIN.w * unit && x < vw;
      el.style.visibility = on ? "visible" : "hidden";
      if (on) el.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    });
  };

  /* ---------- Nyalakan Jakarta: stop at a stop, and its building lights up ---------- */
  const lit = new Set<number>();
  let armed = -1;
  let lightTimer = 0;
  const showLit = (k: number, animate: boolean) => {
    pieces[k]?.classList.add("is-lit");
    if (!animate) pieces[k]?.classList.add("is-done");
    for (const g of glyphs) if (Number(g.dataset.cityGlyph) === k) g.classList.add("is-lit", animate ? "is-new" : "is-on");
    for (const el of litCounts) el.textContent = String(lit.size);
    hud?.classList.toggle("has-lit", lit.size > 0);
  };
  const lightUp = (k: number) => {
    if (lit.has(k) || k < 0 || k >= n) return;
    lit.add(k);
    showLit(k, !paused);
    try {
      sessionStorage.setItem(LIT_KEY, JSON.stringify([...lit].map((i) => chapters[i].id)));
    } catch {}
  };
  /** Parked at stop k (-1: riding): its lights come on in a moment. */
  const armLight = (k: number) => {
    if (k === armed) return;
    armed = k;
    clearTimeout(lightTimer);
    if (k >= 0 && !lit.has(k)) lightTimer = window.setTimeout(() => lightUp(k), LIGHT_MS);
  };
  // lit earlier in this visit (off to a case study and back): on at once
  if (!reduce) {
    try {
      for (const id of JSON.parse(sessionStorage.getItem(LIT_KEY) ?? "[]") as string[]) {
        const k = chapters.findIndex((c) => c.id === id);
        if (k >= 0) lit.add(k);
      }
    } catch {}
    lit.forEach((k) => showLit(k, false));
  }

  /** Resting x offset for each facing: left of the screen facing right, right facing left. */
  const restX = (f: number) => (f > 0 ? 0 : Math.max(0, vw - 2 * scLeft - scW));

  /**
   * U-turn, as seen from the side of the road. Heading turns 0 -> PI (or back)
   * through PI/2, facing the camera, and lingers there a moment. Meanwhile the
   * scooter rides on past its new resting place by the turning radius, swings
   * toward the camera (lower and a little bigger), and comes back into the
   * lane. A new turn waits until this one is done: no turning mid-turn.
   */
  const steer = (now: number) => {
    if (!turn && want !== facing && !gone && !exit) {
      turn = { to: want, t0: now, dust: false };
      facing = want;
    }
    if (!turn) {
      heading = facing > 0 ? 0 : Math.PI;
      scX = restX(facing);
      scZ = lean = 0;
      return;
    }
    const p = clamp01((now - turn.t0) / TURN_MS);
    const u = 2 * smooth(clamp01((p - 0.12) / 0.76)) - 1;
    const k = (1 + Math.sign(u) * Math.abs(u) ** 1.6) / 2; // 0..1, slow through the middle
    heading = turn.to < 0 ? Math.PI * k : Math.PI * (1 - k);
    const sinH = Math.sin(heading);
    const ahead = turn.to < 0 ? 1 : -1; // screen direction it rides before turning
    const x0 = restX(-turn.to);
    const x1 = restX(turn.to);
    scX = x0 + (x1 - x0) * smooth(clamp01(p / 0.5)) + ahead * 0.35 * scW * sinH;
    const dip = Math.min(28, vh * 0.03);
    scZ = dip * ((1 - Math.cos(Math.PI * k)) / 2) * (1 - smooth(clamp01((p - 0.7) / 0.3)));
    lean = -ahead * 18 * sinH;
    if (!turn.dust && sinH > 0.9) {
      turn.dust = true;
      scooter?.classList.remove("is-skid");
      void scooter?.offsetWidth;
      scooter?.classList.add("is-skid");
    }
    if (p >= 1) turn = null;
  };

  /* ---------- the trip summary, once the rider has ridden off ---------- */
  const tripText = (sel: string, text: string) => {
    const el = trip?.querySelector(sel);
    if (el) el.textContent = text;
  };
  const showTrip = (now: number) => {
    lightUp(n - 1); // the last stop lights up as the rider leaves it
    if (!trip) return;
    const secs = rideStart ? Math.max(1, Math.round((now - rideStart) / 1000)) : 0;
    const time = secs >= 60 ? `${Math.floor(secs / 60)} min ${secs % 60} s` : `${secs} s`;
    const km = ((dist - dist0) * KM_PER_STOP).toFixed(1);
    const dark = n - lit.size;
    tripText("[data-trip-lit]", `${lit.size} / ${n}`);
    tripText("[data-trip-km]", `${km} km`);
    tripText("[data-trip-time]", time);
    const left = leftThisVisit(); // at the finish of Kejar senja, if they got there in this visit (senja.ts)
    tripText(
      "[data-trip-note]",
      (left === null ? "" : `You finished Kejar senja ${sunsetWords(left)}. `) + (dark ? `${dark} building${dark > 1 ? "s" : ""} still dark. Ride again and stop there for a moment.` : "Every building is lit. Thanks for reading it all!"),
    );
    trip.dataset.km = km;
    trip.dataset.lit = String(lit.size);
    clearTimeout(tripTimer);
    // once the scooter is off the screen
    tripTimer = window.setTimeout(() => {
      trip.hidden = false;
      tripText("[data-trip-status]", `Trip summary: lit ${lit.size} of ${n} buildings, rode ${km} km in ${time}.`);
    }, EXIT_MS - 200);
  };
  const hideTrip = () => {
    clearTimeout(tripTimer);
    if (trip) trip.hidden = true;
  };
  const onShare = (e: Event) => {
    if ((e.target as Element).closest("[data-trip-close]")) return hideTrip();
    const btn = (e.target as Element).closest<HTMLButtonElement>("[data-trip-share]");
    if (!btn || !trip) return;
    const left = leftThisVisit();
    const text = (trip.dataset.share ?? "")
      .replace("{km}", trip.dataset.km ?? "0")
      .replace("{lit}", trip.dataset.lit ?? "0")
      .replace("{n}", String(n))
      .replace("{sun}", left === null ? "" : `, then ${left < 0 ? "lost to" : "beat"} the sunset by ${seconds(left)}`);
    share(btn, text, `${location.origin}/`, (t) => tripText("[data-trip-status]", t));
  };

  /** x offset that puts the scooter just past the right edge of the screen. */
  const offRight = (f: number) => vw + 24 - (scLeft + restX(f));

  /**
   * The end of the ride: scroll past the last stop and the rider revs, pops a
   * small wheelie, says goodbye and accelerates off the right of the screen.
   * Scroll back up and they come back the way they left: in from the right,
   * already facing left (they turned round off screen), riding back down the road.
   */
  const ending = (now: number, over: number) => {
    if (!gone && !exit && !turn && facing > 0 && over > 0.3) {
      gone = true;
      exit = { mode: "leave", t0: now, from: exitX };
      root.classList.add("is-leaving", "is-revving");
      showTrip(now);
    }
    if (gone && !exit && over < 0.1) {
      gone = false;
      hideTrip();
      want = facing = -1; // only scrolling back up gets here
      pend = 0;
      heading = Math.PI;
      scX = restX(-1);
      exit = { mode: "back", t0: now, from: offRight(-1) };
      root.classList.remove("is-leaving");
    }
    if (!exit) {
      exitX = gone ? offRight(1) : 0;
      wheelie = 0;
      return;
    }
    const t = now - exit.t0;
    if (exit.mode === "leave") {
      if (t > REV_MS) root.classList.remove("is-revving");
      const p = clamp01((t - REV_MS) / (EXIT_MS - REV_MS));
      exitX = exit.from + (offRight(1) - exit.from) * p ** 2.6; // gas: speeding up the whole way
      wheelie = -8 * Math.sin(Math.PI * clamp01((t - 200) / 1000));
      if (t >= EXIT_MS) exit = null;
    } else {
      const p = clamp01(t / BACK_MS);
      exitX = exit.from * (1 - p) ** 3; // rolls back in, slowing down
      wheelie = 0;
      if (p >= 1) exit = null;
    }
  };

  // The traffic: it drives on by itself, on a road that moves with the scroll like the stops.
  const placeCars = () => {
    for (const c of cars) {
      const x = ((((c.x0 + travelled(c, cityT) - at) % c.span) + c.span) % c.span) - 0.8;
      c.el.style.transform = `translate3d(${(x * vw).toFixed(1)}px,0,0)`;
      const b = brakes(c, cityT);
      if (b !== c.braking) c.el.classList.toggle("is-braking", (c.braking = b));
    }
  };

  // What the first view can do without, once the page has settled: the city further on, and as
  // much traffic as Jakarta has at this hour (traffic.ts).
  const offQuiet = reduce
    ? () => {}
    : whenQuiet(() => {
        ahead = 1.5;
        era?.classList.add("is-ahead");
        placeEra();
        sendTraffic(root, flowAt(jakartaHour())).then(
          (road) => {
            cars = road;
            layTraffic(cars, vw);
            placeCars();
            root.querySelector(".traffic")?.animate([{ opacity: 0 }, { opacity: 1 }], 500);
          },
          () => {}, // offline, or a newer build is live: an empty road
        );
      });

  // the scenery moves with the real direction (the scooter has turned round)
  const placeLayers = () => {
    const far = at * vw;
    for (const l of layers) {
      const x = l.period ? (((far * l.factor) % l.period) + l.period) % l.period : 0;
      l.el.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
    }
  };
  const turnWheels = () => {
    const deg = ((((dist * vw + pathPx) / (scW * (WHEEL_R / 360))) * 180) / Math.PI) % 360;
    wheels.forEach((w) => (w.style.transform = `rotate(${deg.toFixed(1)}deg)`));
  };

  let clock = performance.now(); // even frame times (see frameClock), for everything that moves
  const render = () => {
    frame = 0;
    if (guest) return;
    const now = reduce ? performance.now() : clock;
    const y = reduce ? scrollY : pos;
    s = at = stopsAt(y);
    const ds = s - lastS;
    const dt = Math.max(16, now - lastT);
    lastS = s;
    lastT = now;

    if (!reduce) {
      dist += Math.abs(ds);

      // Going the other way for a moment? Make a U-turn (with a little hysteresis).
      // Direction comes from the unclamped position, so scrolling inside the exit
      // zone after the last stop counts too.
      const raw = Math.max(0, (y - rideTop) / seg);
      const dr = raw - lastRaw;
      lastRaw = raw;
      if (dr * want >= 0) pend = 0;
      else pend += dr;
      if (Math.abs(pend) > 0.06) {
        want = -want;
        pend = 0;
      }
      // Back at the very start: turn round and park on the left, ready to ride again.
      if (raw < 0.004 && want < 0) {
        want = 1;
        pend = 0;
      }
      // how far into the goodbye zone, after the last stop (0..1)
      const over = exitLen > 0 ? (y - stopY(n - 1)) / exitLen : 0;
      steer(now);
      ending(now, over);
      placeSigns();
      placeEra();
      placeTrains();
      placeCars();

      // The header tucks away while you ride on, so the captions get the whole
      // window; it comes back at the start and when you scroll back.
      const tuck = s > 0.08 && want > 0 && menuBtn?.getAttribute("aria-expanded") !== "true";
      if (tuck !== tucked) {
        tucked = tuck;
        header?.classList.toggle("is-tucked", tuck);
        root.classList.toggle("is-tucked", tuck);
      }

      placeLayers();
      if (scooter) {
        const x = scX + exitX;
        pathPx += Math.hypot(x - lastScX, scZ - lastScZ);
        lastScX = x;
        lastScZ = scZ;
        turnWheels();
        const bob = Math.sin((dist * vw + pathPx) / 38) * Math.min(1, speed / 30 + (turn ? 1 : 0)) * 1.5;
        const grow = 1 + 0.1 * (scZ / Math.max(1, Math.min(28, vh * 0.03)));
        // side view squashes toward edge-on and mirrors; near head-on the front view takes over
        const c = Math.cos(heading);
        // wheelie pivots on the rear tyre's contact patch (92, 221 in the 360 x 268 viewBox)
        const pdx = -0.2444 * scW * Math.sign(c || 1);
        const pdy = -0.108 * scW * (268 / 360);
        const lift = wheelie
          ? ` translate(${pdx.toFixed(1)}px,${pdy.toFixed(1)}px) rotate(${(wheelie * Math.sign(c || 1)).toFixed(2)}deg) translate(${(-pdx).toFixed(1)}px,${(-pdy).toFixed(1)}px)`
          : "";
        scooter.style.transform = `translate3d(${x.toFixed(1)}px,${(bob + scZ).toFixed(2)}px,0)${lift} scale(${grow.toFixed(3)})`;
        const front = Math.abs(c) < FRONT_COS;
        scooter.classList.toggle("is-front", front);
        const flip = `scaleX(${(Math.sign(c || 1) * Math.max(Math.abs(c), FRONT_COS)).toFixed(3)})`;
        sides.forEach((el) => (el.style.transform = flip));
        if (frontView) frontView.style.transform = `translateX(${(c * 0.18 * scW).toFixed(1)}px) rotate(${lean.toFixed(1)}deg)`;
        root.classList.toggle("is-left", c < 0);
        // the gauges keep to the half of the screen the scooter is not in
        hud?.classList.toggle("is-left", scLeft + scX + scW / 2 > vw / 2);
      }

      // Teleprompter: chapter k's top reaches the window top exactly at s = k.
      if (track && n > 1) {
        const k = Math.min(n - 2, Math.floor(s));
        // The last chapter scrolls on by what does not fit, before the goodbye.
        const offset = tops[k] + (s - k) * (tops[k + 1] - tops[k]) + tail * smooth(clamp01(over / 0.3));
        const ease = 1 - Math.exp(-Math.min(dt, 50) / 150);
        headMid += ((tucked ? 0 : headH) - headMid) * ease;
        headNow += (headMid - headNow) * ease;
        track.style.transform = `translate3d(0,${(headNow - offset).toFixed(1)}px,0)`;
        // Comic captions pop in as a chapter comes up into the window, and are
        // reset only once it is out of sight below, so nothing vanishes while read.
        for (let j = 1; j < n; j++) {
          const top = tops[j] - offset;
          const show = top < winH * 0.8 ? true : top > winH ? false : shown[j];
          if (show !== shown[j]) chapters[j].classList.toggle("is-in", (shown[j] = show));
        }
      }
    }

    // riding off at the end: the needle swings up with the throttle
    const gas = exit?.mode === "leave" ? 30 + (LIMIT_KMH - 30) * clamp01((now - exit.t0 - REV_MS) / 900) : 0;
    const target = Math.min(LIMIT_KMH, Math.max(gas, (Math.abs(ds) / dt) * 1000 * (LIMIT_KMH / MAX_STOPS)));
    speed += (target - speed) * (target > speed ? 0.35 : 0.08);

    if (needle) needle.style.transform = `rotate(${(-120 + (speed / 120) * 240).toFixed(1)}deg)`;
    if (odo) odo.textContent = `ODO ${(dist * KM_PER_STOP).toFixed(1).padStart(5, "0")}`;

    if (tlTrack && tlDot && tlFill && n) {
      const p = (s + 0.5) / n;
      tlFill.style.transform = `scaleX(${p.toFixed(4)})`;
      tlDot.style.transform = `translateX(${(p * tlW).toFixed(1)}px)`;
    }
    setActive(Math.min(n - 1, Math.round(s)));
    hud?.classList.toggle("is-hidden", y + vh * 0.5 > rideEnd);

    const nowIdle = speed < 2 && !turn;
    if (!rideStart && !nowIdle) rideStart = now;
    if (!reduce) armLight(nowIdle && !gone && Math.abs(s - Math.round(s)) < 0.3 ? Math.round(s) : -1);
    if (nowIdle !== idle) {
      // pulling away from the start: BRMM!
      if (idle && !nowIdle && root.dataset.pose === "start" && !reduce) {
        root.classList.add("is-revving");
        clearTimeout(revTimer);
        revTimer = window.setTimeout(() => root.classList.remove("is-revving"), 1100);
      }
      idle = nowIdle;
      root.classList.toggle("is-idle", idle);
    }

    if (speed > 0.3 || Math.abs(headNow - (tucked ? 0 : headH)) > 0.3 || turn || exit || (want !== facing && !gone)) frame = requestAnimationFrame(render);
    else speed = 0;
    if (!turn && facing > 0) facesOn?.();
  };

  const schedule = () => {
    frame ||= requestAnimationFrame(render);
  };

  const onScroll = schedule;
  // a phone's address bar only changes the height, which the ride (in svh) ignores
  const onResize = () => {
    if (innerWidth !== vw) measure();
    schedule();
  };

  // Hash links / prev-next land level with a stop's sign, not on the slide element.
  setScrollResolver((el) => {
    const k = chapters.indexOf(el);
    if (k < 0 || reduce) return null;
    onJump(); // before the scroll that comes now: after it, this would cancel it
    return stopY(k);
  });

  const step = (e: Event) => {
    const d = Number((e.currentTarget as HTMLElement).dataset.step);
    const k = Math.max(0, Math.min(n - 1, Math.round(s) + d));
    if (chapters[k]) scrollToEl(chapters[k]);
  };
  const arrows = [...(hud?.querySelectorAll<HTMLButtonElement>("[data-step]") ?? [])];

  // Keyboard: tabbing to a stop's link rides there, so its text is in view. Not for a mouse: the link must not move under the click.
  const onFocus = (e: FocusEvent) => {
    const el = e.target as HTMLElement;
    if (reduce || !el.matches("a:focus-visible, button:focus-visible")) return;
    const k = chapters.findIndex((c) => c.contains(el));
    if (k < 0 || Math.abs(s - k) < 0.02) return;
    scrollToEl(chapters[k]);
  };

  /* ---------- following the scroll ---------- */
  /** The page's scroll position. Safari rounds scrollY to whole pixels; Lenis knows it exactly. */
  const pageY = () => {
    const lenis = getLenis();
    return lenis?.isScrolling === "smooth" ? lenis.animatedScroll : scrollY;
  };
  let seenY = scrollY; // last scroll position we know of: any other means someone scrolls
  let movedAt = 0;
  let following = false; // the ride is on its way to a scroll position someone chose
  let vel = 0; // px per second while following
  let shift = 0; // where they want to be = scrollY + shift (see the change of direction below)
  let capped = false; // scrolled by wheel or finger, not by a click, a key or a link
  let feel = GLIDE;
  let fingers = false; // holding the page (or the mouse button) holds the ride
  let settled = true; // page and ride were brought together since the last scrolling
  // Landed on a #stop. Safari then jumps to the element by itself, some px off,
  // which would read as riding back: hold the stop until the first input.
  let landed = -1;
  let landedTill = 0;

  const drive = (now: number, dt: number) => {
    if (landed >= 0 && now < landedTill && Math.abs(scrollY - stopY(landed)) > 0.5) scrollTo(0, stopY(landed));
    const y0 = pageY();
    const step = y0 - seenY;
    if (Math.abs(step) > 0.5) {
      // Changing direction counts at once: what was left to ride the other way is dropped.
      if (capped && step * (seenY + shift - pos) < 0) {
        shift = pos - seenY;
        vel = 0;
      }
      movedAt = now;
      following = true;
      settled = false;
    }
    seenY = y0;
    const gap = y0 + shift - pos;

    // Someone is scrolling: follow, up to the top speed. A capped ride rolls on a
    // moment after the input stops, so a short scroll is ridden all the way.
    if (fingers || now - movedAt < 100 || (following && Math.abs(gap) > 1 && (!capped || now - movedAt < COAST_MS))) {
      let move = 0;
      if (following) {
        if (capped) {
          const top = MAX_STOPS * seg;
          vel += (Math.max(-top, Math.min(top, gap * feel.pull)) - vel) * (1 - Math.exp(-dt / feel.settle));
          move = vel * dt;
        } else move = gap * Math.min(1, 12 * dt);
        if (Math.abs(gap) < 1 || move / gap > 1) move = gap;
      }
      pos += move;
      if (move) schedule();
      return;
    }
    following = false;
    vel = 0;
    // Standing still: bring the page to where the ride is, once, which drops what
    // is left of a hard flick (nothing moves on screen). A pixel or so is only
    // rounding, and syncing for it every frame would cancel the next smooth scroll.
    if (!settled) {
      settled = true;
      if (Math.abs(gap) > 1.5 || shift) sync();
    }
  };
  /** Put the page's own scroll position where the ride is (nothing moves on screen). */
  const sync = () => {
    getLenis()?.scrollTo(pos, { immediate: true });
    if (Math.abs(scrollY - pos) > 1) scrollTo(0, pos);
    seenY = scrollY;
    shift = 0;
  };
  // Every input starts from where the ride is now.
  const onScrollInput = (e: WheelEvent) => {
    landed = -1;
    if (guest) return;
    const ahead = (getLenis()?.targetScroll ?? scrollY) - pos; // still to come from earlier scrolling
    if (!following || e.deltaY * ahead < 0) sync();
    capped = true;
    feel = GLIDE;
  };
  const onJump = () => {
    landed = -1;
    if (guest) return;
    if (!following) sync();
    capped = false;
  };
  const onDown = (e: Event) => {
    landed = -1;
    if (guest) return;
    fingers = true;
    const touch = e.type === "touchstart"; // a mouse may be dragging the scrollbar
    if (!touch && following) return;
    sync(); // a finger also catches a flick that is still going
    capped = touch;
    feel = GRIP;
  };
  const onUp = (e: Event) => {
    if (e.type === "blur" && e.target !== window) return; // only when the window itself loses focus
    fingers = "touches" in e && (e as TouchEvent).touches.length > 0;
  };
  const onMouse = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (!e.buttons) fingers = false; // a right-click menu swallows the mouseup
  };

  /* ---------- trains and traffic: always moving, even while you read ---------- */
  let paused = false;
  let onScreen = true;
  let amb = 0;
  const sinceLast = frameClock();
  const ambient = (now: number) => {
    amb = requestAnimationFrame(ambient);
    const ms = sinceLast(now);
    clock += ms;
    if (guest) {
      if (!guest.frame(ms)) return;
      cityT += ms / 1000;
      return placeTrains();
    }
    const due = frame !== 0; // render runs in this frame too, after this, and places them with the stops
    drive(now, Math.min(0.05, Math.max(0.001, ms / 1000)));
    // held: Tanding is open over the ride (app.ts), and the game has the frames
    if (paused || !onScreen || document.hidden || document.documentElement.classList.contains("is-held")) return;
    cityT += ms / 1000;
    if (due) return;
    placeTrains();
    placeCars();
  };
  const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting));
  io.observe(root);

  /* ---------- pause all motion (WCAG 2.2.2), remembered ---------- */
  const motionBtn = hud?.querySelector<HTMLButtonElement>("[data-motion]");
  const setPaused = (p: boolean) => {
    paused = p;
    root.classList.toggle("is-paused", p);
    motionBtn?.setAttribute("aria-pressed", String(p));
    const label = motionBtn?.querySelector(".sr-only");
    if (label) label.textContent = p ? "Play animations" : "Pause animations";
  };
  const onMotion = () => {
    setPaused(!paused);
    try {
      localStorage.setItem("ez-motion", paused ? "off" : "on");
    } catch {}
  };
  try {
    setPaused(localStorage.getItem("ez-motion") === "off");
  } catch {}

  /* ---------- on loan to the game at the last stop (senja.ts) ---------- */
  let facesOn: (() => void) | null = null;
  const park = () => {
    pos = stopY(n - 1);
    sync();
    s = lastS = at = n - 1;
    lastRaw = n - 1;
    want = facing = 1;
    pend = heading = scX = scZ = lean = exitX = wheelie = lastScX = lastScZ = speed = 0;
    turn = exit = null;
    gone = false;
    idle = false;
    active = -1;
    root.classList.remove("is-leaving", "is-revving");
  };
  if (!reduce && scooter)
    lend = async (g) => {
      const world = root.querySelector<HTMLElement>(".ride-world") ?? root;
      let riderX = 0;
      if (gone || exit) {
        // he has ridden off to the right: he comes in again from the left
        hideTrip();
        park();
        riderX = -(scLeft + 1.4 * scW);
      } else if (facing < 0 || turn) {
        // a U-turn first
        want = 1;
        schedule();
        await new Promise<void>((ok) => (facesOn = ok));
        facesOn = null;
      }
      guest = g;
      cancelAnimationFrame(frame);
      frame = 0;
      armLight(-1);
      const start = Math.min(s, n - 1);
      throughT = cityT;
      through = trains.map((_, i) => {
        const [a, b] = [trainAt(i), shuttle(cityT + 0.1 + (i * prof.cycle) / trains.length)];
        return { from: a, v: (b < a || (a === b && i % 2) ? -1 : 1) * TRAIN_V * unit };
      });
      const place = () => {
        placeSigns();
        placeEra();
        placeLayers();
      };
      return {
        root,
        world,
        rider: scooter,
        riderX,
        left: (n - 1 - start) * vw,
        move(px) {
          at += px / vw;
          place();
        },
        rewind() {
          at = n - 1;
          place();
        },
        roll(metres) {
          pathPx += metres * (scW / SCOOTER_M);
          turnWheels();
        },
        give() {
          if (guest !== g) return;
          guest = through = null;
          park();
          render();
        },
      };
    };

  /* ---------- wire up ---------- */
  const ro = new ResizeObserver(() => {
    measure();
    schedule();
  });
  ro.observe(root);
  measure();

  // Arriving with #chapter in the URL: park at that stop.
  const fromHash = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (fromHash && chapters.includes(fromHash) && !reduce) {
    landed = chapters.indexOf(fromHash);
    landedTill = performance.now() + 1500;
    const y = stopY(landed);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { immediate: true });
    else scrollTo(0, y);
  }
  pos = scrollY;
  ready = true;
  s = lastS = dist = dist0 = stopsAt(pos);
  lastRaw = Math.max(0, (pos - rideTop) / seg);
  render();

  const ac = new AbortController();
  if (!reduce) {
    amb = requestAnimationFrame(ambient);
    const on = (types: string[], fn: (e: any) => void) =>
      types.forEach((t) => addEventListener(t, fn, { passive: true, capture: true, signal: ac.signal }));
    on(["wheel"], onScrollInput);
    on(["keydown", "click"], onJump);
    on(["touchstart", "mousedown"], onDown);
    on(["touchend", "touchcancel", "mouseup", "blur", "dragend"], onUp);
    on(["pointermove"], onMouse);
  }
  motionBtn?.addEventListener("click", onMotion);
  trip?.addEventListener("click", onShare);
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onResize, { passive: true });
  root.addEventListener("focusin", onFocus);
  arrows.forEach((b) => b.addEventListener("click", step));

  return () => {
    lend = guest = null;
    setScrollResolver(null);
    ac.abort();
    cancelAnimationFrame(amb);
    clearTimeout(revTimer);
    clearTimeout(urlTimer);
    clearTimeout(lightTimer);
    offQuiet();
    io.disconnect();
    motionBtn?.removeEventListener("click", onMotion);
    trip?.removeEventListener("click", onShare);
    hideTrip();
    ro.disconnect();
    cancelAnimationFrame(frame);
    removeEventListener("scroll", onScroll);
    removeEventListener("resize", onResize);
    root.removeEventListener("focusin", onFocus);
    arrows.forEach((b) => b.removeEventListener("click", step));
    if (track) track.style.transform = "";
    root.classList.remove("is-idle", "is-revving", "is-paused", "is-left", "is-leaving", "is-live");
    chapters.forEach((c) => c.classList.remove("is-in"));
    hud?.classList.remove("is-left");
    header?.classList.remove("is-tucked");
    root.classList.remove("is-tucked");
    [...sides, frontView].forEach((el) => el && (el.style.transform = ""));
    scooter?.classList.remove("is-front", "is-skid");
    if (scooter) scooter.style.transform = "";
  };
}
