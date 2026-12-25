/**
 * Jakarta traffic by the hour, Jakarta time: empty roads before dawn, the
 * morning rush, a steady day, a jam on the way home and the night thinning
 * out. The sky stays at dusk; only the traffic keeps the clock.
 * ?hour=17 shows a given hour.
 */
export interface Flow {
  name: "empty" | "light" | "steady" | "busy" | "jam";
  /** vehicles in the far lane */
  count: number;
  /** their speed, times the usual */
  pace: number;
  /** for the header, next to the clock; nothing for an ordinary hour */
  words: string;
}

export function jakartaHour(): number {
  const q = new URLSearchParams(location.search).get("hour");
  if (q !== null && /^\d{1,2}$/.test(q) && +q < 24) return +q;
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date()));
}

export function flowAt(h: number): Flow {
  if (h < 5) return { name: "empty", count: 1, pace: 1.3, words: "empty roads" };
  if (h < 6) return { name: "light", count: 2, pace: 1.15, words: "" };
  if (h < 10) return { name: "busy", count: 5, pace: 0.7, words: "morning rush" };
  if (h < 16) return { name: "steady", count: 3, pace: 1, words: "" };
  if (h < 20) return { name: "jam", count: 7, pace: 0.3, words: "rush hour" };
  if (h < 22) return { name: "steady", count: 3, pace: 1, words: "" };
  return { name: "light", count: 2, pace: 1.15, words: "" };
}

export interface Vehicle {
  el: HTMLElement;
  /** start position and speed, in viewport widths (and per second) */
  x0: number;
  v: number;
  /** the loop it drives round, in viewport widths */
  span: number;
  /** stop and go */
  jam: boolean;
}

/** which vehicles, in order of who is still out at that hour: an ojol rider first */
const ORDER = ["ojol", "bajaj", "angkot", "ojol", "angkot", "ojol", "bajaj"];
const SPAN = 4.4; // the usual loop: a vehicle comes round again every 4.4 screens

/**
 * Puts the hour's traffic on the road: the three drawn vehicles, each used
 * once and copied when the hour needs more. In a jam they queue nose to tail
 * on a loop just long enough, all at one crawling, stop-and-go pace; at other
 * hours they spread out and keep their own speeds.
 */
export function placeTraffic(root: HTMLElement, flow: Flow): Vehicle[] {
  const lane = root.querySelector<HTMLElement>(".traffic");
  const drawn = [...root.querySelectorAll<HTMLElement>("[data-car]")];
  if (!lane || !drawn.length) return [];
  const kind = (el: HTMLElement) => [...el.classList].find((c) => c.startsWith("car-"))?.slice(4) ?? "";
  const unused = new Set(drawn);
  const els = ORDER.slice(0, flow.count).map((k) => {
    const own = [...unused].find((el) => kind(el) === k);
    if (own) {
      unused.delete(own);
      return own;
    }
    const copy = (drawn.find((el) => kind(el) === k) ?? drawn[0]).cloneNode(true) as HTMLElement;
    lane.append(copy);
    return copy;
  });
  unused.forEach((el) => el.remove());
  document.documentElement.dataset.traffic = flow.name;

  const vw = innerWidth || 1;
  if (flow.name === "jam") {
    let x = 0;
    const out = els.map((el) => {
      const at = x;
      x += el.offsetWidth / vw + 0.035 + ((at * 7.3) % 1) * 0.03;
      return { el, x0: at, v: 0.1 * flow.pace, span: 0, jam: true };
    });
    const span = Math.max(1.9, x);
    return out.map((c) => ({ ...c, span }));
  }
  const same = flow.name === "busy"; // the morning rush moves as one
  return els.map((el, i) => ({
    el,
    x0: (i * SPAN) / els.length + 0.15,
    v: (same ? 0.1 : Number(el.dataset.v ?? 0.1)) * flow.pace,
    span: SPAN,
    jam: false,
  }));
}

/** how far a vehicle has gone after t seconds: steady, or a crawl that stops and goes */
export function travelled(c: Vehicle, t: number) {
  const W = 0.9; // one stop and go every 7 s
  return c.v * (c.jam ? t - (0.8 * Math.sin(W * t)) / W : t);
}
