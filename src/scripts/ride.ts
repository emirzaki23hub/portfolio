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
 *  - left alone, the page scrolls itself at an easy pace (the autopilot), slower
 *    at each stop so there is time to read. At the end the rider comes back, at
 *    the start they set off again: an endless loop,
 *  - scrolling goes faster, up to a top speed (MAX_STOPS): the ride follows the
 *    scroll position at that speed, and what a hard flick had left is dropped.
 *    The page itself scrolls natively, and the timeline and the keyboard are
 *    not limited, so nobody has to sit through the ride to get somewhere. The
 *    autopilot moves the ride, not the page: the scroll position is brought
 *    along only now and then (sync), as scrolling the page every frame is slow
 *    in Safari and gets in the way of a finger,
 *  - when nothing moves (paused, or a finger holds the page) the engine idles,
 *  - the URL follows the ride (/#bengkel), so a reload, a shared link or Back
 *    from a case study comes back to the same stop.
 * No JS / reduced motion: CSS shows the chapters as a normal page instead.
 */

import { getLenis, scrollToEl, setScrollResolver } from "./smooth";

type Cleanup = () => void;

const KM_PER_STOP = 1.7;

/** What the rider does while parked at each kind of stop (see Scooter.astro). */
const POSE: Record<string, string> = { intro: "start", edu: "grad", job: "ride", project: "point", garage: "wrench", park: "wave" };

const pad = (n: number) => String(n).padStart(2, "0");
const TURN_MS = 1900;
const WHEEL_R = 32; // in the scooter's 360-wide viewBox (Scooter.astro)
/** Below this |cos(heading)| the front view replaces the side view (about 66°,
 * where the squashed side view is as wide as the front view). */
const FRONT_COS = 0.41;
const EXIT_MS = 1800; // rev, wheelie, gone
const BACK_MS = 1300;
const REV_MS = 320;
/** Autopilot: seconds for one stop (by its amount of text), and between stops. */
const readTime = (words: number) => Math.min(16, Math.max(8, 4 + words / 4));
const LAST_S = 18; // the contact stop, before riding off
const CRUISE_KMH = 20; // what the speedometer shows meanwhile
const BETWEEN_S = 4; // pace halfway between two stops, in seconds per stop
const BACK_RATE = 1.8; // the way back has been read already
const MAX_STOPS = 0.7; // top speed by wheel or finger, in stops per second
const SET_OFF_MS = 2600; // a look at the opening (and the garage door) first
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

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
  const cars = [...root.querySelectorAll<HTMLElement>("[data-car]")].map((el) => ({
    el,
    x0: Number(el.dataset.x0 ?? 0),
    v: Number(el.dataset.v ?? 0.05),
  }));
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
  // sizes read once, not every frame: reading them after a write costs a layout
  let vw = innerWidth;
  let vh = innerHeight;
  let tlW = 0;
  let tail = 0; // px of the last chapter that do not fit the window

  let ready = false;
  const measure = () => {
    const at = (pos - rideTop) / seg; // a new size moves the stops, not the rider
    vw = innerWidth;
    vh = innerHeight;
    tlW = tlTrack?.offsetWidth ?? 0;
    headH = header?.offsetHeight ?? 0;
    if (!tucked) headNow = headH;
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
  let auto = false; // the autopilot is driving
  let pos = 0; // where the ride is, px: at most a moment behind scrollY
  let active = -1;
  let frame = 0;
  let idle = false;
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
      const u = k - s; // where the stop really is, in stops from the rider
      const visible = u > -signX - 0.9 && u < 1.05 - signX;
      el.style.visibility = visible ? "" : "hidden";
      el.classList.toggle("is-here", Math.abs(u) < 0.45);
      if (visible) el.style.transform = `translate3d(${((signX + u) * vw).toFixed(1)}px,0,0)`;
    });
  };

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
    }
    if (gone && !exit && over < 0.1) {
      gone = false;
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

  const render = () => {
    frame = 0;
    const now = performance.now();
    const y = reduce ? scrollY : pos;
    s = stopsAt(y);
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

      // The header tucks away while you ride on, so the captions get the whole
      // window; it comes back at the start and when you scroll back.
      const tuck = s > 0.08 && want > 0 && menuBtn?.getAttribute("aria-expanded") !== "true";
      if (tuck !== tucked) {
        tucked = tuck;
        header?.classList.toggle("is-tucked", tuck);
        root.classList.toggle("is-tucked", tuck);
      }

      // scenery moves with the real direction (the scooter has turned round)
      const far = s * vw;
      for (const l of layers) {
        const x = l.period ? (((far * l.factor) % l.period) + l.period) % l.period : 0;
        l.el.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
      }
      if (scooter) {
        const x = scX + exitX;
        pathPx += Math.hypot(x - lastScX, scZ - lastScZ);
        lastScX = x;
        lastScZ = scZ;
        const px = dist * vw + pathPx;
        const wheelR = scW * (WHEEL_R / 360);
        const deg = (((px / wheelR) * 180) / Math.PI) % 360;
        wheels.forEach((w) => (w.style.transform = `rotate(${deg.toFixed(1)}deg)`));
        const bob = Math.sin(px / 38) * Math.min(1, speed / 30 + (turn ? 1 : 0)) * 1.5;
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
        headNow += ((tucked ? 0 : headH) - headNow) * (1 - Math.exp(-dt / 90));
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
    const gas = exit?.mode === "leave" ? 30 + 90 * clamp01((now - exit.t0 - REV_MS) / 900) : 0;
    const target = Math.max(gas, auto ? CRUISE_KMH : 0, Math.min(120, (Math.abs(ds) / dt) * 1000 * 60));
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
    return k >= 0 && !reduce ? stopY(k) : null;
  });

  const step = (e: Event) => {
    const d = Number((e.currentTarget as HTMLElement).dataset.step);
    const k = Math.max(0, Math.min(n - 1, Math.round(s) + d));
    if (chapters[k]) scrollToEl(chapters[k]);
  };
  const arrows = [...(hud?.querySelectorAll<HTMLButtonElement>("[data-step]") ?? [])];

  // Keyboard: tabbing to a stop's link rides there, so its text is in view (and
  // the autopilot waits). Not for a mouse: the link must not move under the click.
  const onFocus = (e: FocusEvent) => {
    const el = e.target as HTMLElement;
    if (reduce || !el.matches("a:focus-visible, button:focus-visible")) return;
    const k = chapters.findIndex((c) => c.contains(el));
    if (k < 0 || Math.abs(s - k) < 0.02) return;
    onJump();
    scrollToEl(chapters[k]);
  };

  /* ---------- paint picker ---------- */
  const swatches = [...(hud?.querySelectorAll<HTMLButtonElement>("[data-paint]") ?? [])];
  const syncSwatches = (value: string) =>
    swatches.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.paint === value)));
  const current = document.documentElement.style.getPropertyValue("--paint").trim();
  if (current) syncSwatches(current);
  const onPaint = (e: Event) => {
    const value = (e.currentTarget as HTMLElement).dataset.paint!;
    document.documentElement.style.setProperty("--paint", value);
    syncSwatches(value);
    try {
      localStorage.setItem("ez-paint", value);
    } catch {}
  };

  /* ---------- autopilot ---------- */
  const pace = chapters.map((c, k) => (k === n - 1 ? LAST_S : readTime((c.textContent ?? "").trim().split(/\s+/).length)));
  /** Seconds per stop at position s: the stop's own pace there, BETWEEN_S halfway to the next. */
  const secsAt = (at: number) => {
    const k = Math.round(at);
    return BETWEEN_S + (pace[k] - BETWEEN_S) * (1 + Math.cos(2 * Math.PI * (at - k)));
  };
  let dir = 1; // follows the rider; turns at both ends
  let gear = 0; // speed as a multiple of the autopilot's pace; eases to 1, or to 0 to stand still
  let seenY = scrollY; // last scroll position we know of: any other means someone scrolls
  let movedAt = 0;
  let following = false; // the ride is on its way to a scroll position someone chose
  let vel = 0; // px per second while following
  let shift = 0; // where they want to be = scrollY + shift (see the change of direction below)
  let capped = false; // scrolled by wheel or finger, not by a click, a key or a link
  let waitTill = performance.now() + SET_OFF_MS;
  let atEnd = false;
  let fingers = false; // holding the page (or the mouse button) holds the ride
  let lastMouse = 0;
  // Landed on a #stop. Safari then jumps to the element by itself, some px off,
  // which would read as riding back: hold the stop until the first input.
  let landed = -1;
  let landedTill = 0;

  /** Someone is aiming at, reading with, or selecting something here: stand still. */
  const busy = (now: number) => {
    if (menuBtn?.getAttribute("aria-expanded") === "true") return true;
    const a = document.activeElement;
    if (a?.matches("a:focus-visible, button:focus-visible") && a.closest("[data-chapter], [data-sign]")) return true;
    // only while the mouse moves: a billboard passing under a resting one does not count
    if (now - lastMouse < 3000 && root.querySelector(":is([data-chapter], [data-sign]) :is(a, button):hover")) return true;
    return !(getSelection()?.isCollapsed ?? true);
  };

  const drive = (now: number, dt: number) => {
    if (landed >= 0 && now < landedTill && Math.abs(scrollY - stopY(landed)) > 0.5) scrollTo(0, stopY(landed));
    const y0 = scrollY;
    const v = (seg / secsAt(s)) * (dir < 0 ? BACK_RATE : 1); // px per second
    const step = y0 - seenY;
    if (Math.abs(step) > 0.5) {
      // Changing direction counts at once: what was left to ride the other way is dropped.
      if (capped && step * (seenY + shift - pos) < 0) {
        shift = pos - seenY;
        vel = 0;
      }
      movedAt = now;
      following = true;
      if (atEnd) waitTill = 0;
      atEnd = false;
    }
    seenY = y0;
    const gap = y0 + shift - pos;

    // Someone is scrolling: follow, up to the top speed.
    if (fingers || now - movedAt < 100 || (following && !capped && Math.abs(gap) > 1)) {
      auto = false;
      let move = 0;
      if (following) {
        if (capped) {
          const top = MAX_STOPS * seg;
          vel += (Math.max(-top, Math.min(top, gap * 8)) - vel) * (1 - Math.exp(-dt / 0.06));
          move = vel * dt;
        } else move = gap * Math.min(1, 12 * dt);
        if (Math.abs(gap) < 1 || move / gap > 1) move = gap;
        dir = want;
      }
      pos += move;
      gear = capped ? Math.abs(move) / dt / v : 0;
      if (move) schedule();
      return;
    }
    following = false;
    vel = 0;

    const end = rideEnd - vh;
    if (now >= waitTill && (dir > 0 ? pos >= end - 1 : pos <= 0.5)) {
      // let the goodbye, or the turn at the start, play out before going the other way
      waitTill = now + (atEnd ? 0 : dir > 0 ? EXIT_MS + 900 : TURN_MS + 900);
      if (atEnd) dir = -dir;
      atEnd = !atEnd;
      gear = 0;
    }
    const goal = paused || now < waitTill || busy(now) ? 0 : 1;
    gear += (goal - gear) * (1 - Math.exp(-dt / 0.45));
    if (!goal && gear < 0.03) gear = 0;
    auto = gear > 0;
    if (auto) {
      pos = Math.min(end, Math.max(0, pos + dir * Math.min(v * gear, MAX_STOPS * seg) * dt));
      schedule();
    }
    // bring the page along: also drops what is left of a hard flick
    if (Math.abs(y0 - pos) > vh * 0.5 && now - movedAt > 600) sync();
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
    const ahead = (getLenis()?.targetScroll ?? scrollY) - pos; // still to come from earlier scrolling
    if (!following || e.deltaY * ahead < 0) sync();
    capped = true;
  };
  const onJump = () => {
    landed = -1;
    if (!following) sync();
    capped = false;
  };
  const onDown = (e: Event) => {
    landed = -1;
    fingers = true;
    const touch = e.type === "touchstart"; // a mouse may be dragging the scrollbar
    if (!touch && following) return;
    sync(); // a finger also catches a flick that is still going
    capped = touch;
  };
  const onUp = (e: Event) => {
    if (e.type === "blur" && e.target !== window) return; // only when the window itself loses focus
    fingers = "touches" in e && (e as TouchEvent).touches.length > 0;
  };
  const onMouse = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    lastMouse = performance.now();
    if (!e.buttons) fingers = false; // a right-click menu swallows the mouseup
  };

  /* ---------- traffic: always moving, even while you read ---------- */
  let paused = false;
  let onScreen = true;
  let amb = 0;
  const t0 = performance.now();
  const SPAN = 4.4; // viewport widths a car travels before it comes round again
  let lastAmb = t0;
  const ambient = (now: number) => {
    amb = requestAnimationFrame(ambient);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastAmb) / 1000));
    lastAmb = now;
    drive(now, dt);
    if (paused || !onScreen || document.hidden) return;
    const t = (now - t0) / 1000;
    for (const c of cars) {
      const x = ((((c.x0 + t * c.v - s) % SPAN) + SPAN) % SPAN) - 0.8;
      c.el.style.transform = `translate3d(${(x * vw).toFixed(1)}px,0,0)`;
    }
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
  s = lastS = dist = stopsAt(pos);
  lastRaw = Math.max(0, (pos - rideTop) / seg);
  render();

  const ac = new AbortController();
  if (!reduce) {
    amb = requestAnimationFrame(ambient);
    const on = (types: string[], fn: (e: any) => void) =>
      types.forEach((t) => addEventListener(t, fn, { passive: true, capture: true, signal: ac.signal }));
    on(["wheel"], onScrollInput);
    on(["keydown", "click", "hashchange"], onJump);
    on(["touchstart", "mousedown"], onDown);
    on(["touchend", "touchcancel", "mouseup", "blur", "dragend"], onUp);
    on(["pointermove"], onMouse);
  }
  motionBtn?.addEventListener("click", onMotion);
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onResize, { passive: true });
  root.addEventListener("focusin", onFocus);
  arrows.forEach((b) => b.addEventListener("click", step));
  swatches.forEach((b) => b.addEventListener("click", onPaint));

  return () => {
    setScrollResolver(null);
    ac.abort();
    cancelAnimationFrame(amb);
    clearTimeout(revTimer);
    clearTimeout(urlTimer);
    io.disconnect();
    motionBtn?.removeEventListener("click", onMotion);
    ro.disconnect();
    cancelAnimationFrame(frame);
    removeEventListener("scroll", onScroll);
    removeEventListener("resize", onResize);
    root.removeEventListener("focusin", onFocus);
    arrows.forEach((b) => b.removeEventListener("click", step));
    swatches.forEach((b) => b.removeEventListener("click", onPaint));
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
