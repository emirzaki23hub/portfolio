/**
 * Jakarta traffic by the hour, Jakarta time: empty roads before dawn, the
 * morning rush, a steady day, a jam on the way home and the night thinning
 * out. The sky stays at dusk; only the traffic keeps the clock.
 * ?hour=17 shows a given hour.
 *
 * Ten different vehicles (src/lib/vehicles.ts), drawn from at random, so no two
 * on the road are alike and the next visit meets others. The cars keep one lane
 * and one speed; those on two wheels ride on its near side, a little faster.
 */
import type { VehicleKind } from "../lib/vehicles";

export interface Flow {
  name: "empty" | "light" | "steady" | "busy" | "jam";
  /** how many are out: cars, and on two wheels */
  cars: number;
  bikes: number;
  /** their speed, times the usual */
  pace: number;
  /** always out at this hour */
  always?: VehicleKind;
  /** for the header, next to the clock; nothing for an ordinary hour */
  words: string;
}

export function jakartaHour(): number {
  const q = new URLSearchParams(location.search).get("hour");
  if (q !== null && /^\d{1,2}$/.test(q) && +q < 24) return +q;
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date()));
}

export function flowAt(h: number): Flow {
  if (h < 5) return { name: "empty", cars: 1, bikes: 0, pace: 1.3, words: "empty roads" };
  if (h < 6) return { name: "light", cars: 1, bikes: 1, pace: 1.15, words: "" };
  if (h < 10) return { name: "busy", cars: 3, bikes: 2, pace: 0.7, always: "family", words: "morning rush" }; // the school run
  if (h < 16) return { name: "steady", cars: 2, bikes: 1, pace: 1, words: "" };
  if (h < 20) return { name: "jam", cars: 6, bikes: 4, pace: 0.3, words: "rush hour" };
  if (h < 22) return { name: "steady", cars: 2, bikes: 1, pace: 1, words: "" };
  return { name: "light", cars: 1, bikes: 1, pace: 1.15, words: "" };
}

export interface Vehicle {
  el: HTMLElement;
  bike: boolean;
  /** start position and speed, in viewport widths (and per second) */
  x0: number;
  v: number;
  /** the loop it drives round, in viewport widths */
  span: number;
  /** in the queue of a jam: where it is in the stop and go that runs back along it (radians) */
  wave?: number;
  braking?: boolean;
}

const CAR_V = 0.11; // viewport widths per second
const BIKE_V = 0.16;
const SPAN = 4.4; // the usual loop: a vehicle comes round again every 4.4 screens
const GAP = 0.055; // between two cars of a jam, at least: the stop and go takes up to half of it
const STOP_GO = 0.9; // one stop and go every 7 s

const shuffled = <T>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Sends out the hour's traffic. Its drawings load apart from the page, which does not wait for them. */
export async function sendTraffic(root: HTMLElement, flow: Flow): Promise<Vehicle[]> {
  document.documentElement.dataset.traffic = flow.name;
  const lane = root.querySelector<HTMLElement>(".traffic");
  if (!lane) return [];
  const { vehicles } = await import("../lib/vehicles");
  const jam = flow.name === "jam";
  const kinds = shuffled(Object.keys(vehicles) as VehicleKind[])
    .filter((k) => jam || !vehicles[k].jam)
    .sort((a, b) => Number(b === flow.always) - Number(a === flow.always));
  const cars = kinds.filter((k) => !vehicles[k].bike).slice(0, flow.cars);
  const bikes = kinds.filter((k) => vehicles[k].bike).slice(0, flow.bikes);

  lane.innerHTML = [...cars, ...bikes]
    .map((k) => {
      const { w, bike, tail, svg } = vehicles[k];
      const brake = tail ? `<i class="brake" style="left:${((tail[0] / w) * 100).toFixed(1)}%;top:${tail[1]}%"></i>` : "";
      return `<div class="car${bike ? " is-bike" : ""}" data-car="${k}"><svg viewBox="0 0 ${w} 100">${svg}</svg>${brake}</div>`;
    })
    .join("");
  const els = [...lane.querySelectorAll<HTMLElement>(".car")];
  const row = (n: number, from: number, bike: boolean) =>
    els.slice(from, from + n).map((el, i) => ({
      el,
      bike,
      x0: ((i + (bike ? 0.5 : 0)) * SPAN) / n + 0.15,
      v: bike ? BIKE_V * (jam ? 0.5 : flow.pace) : CAR_V * flow.pace,
      span: SPAN,
      wave: jam && !bike ? (i / n) * 2 * Math.PI : undefined,
    }));
  return [...row(cars.length, 0, false), ...row(bikes.length, cars.length, true)];
}

/**
 * A jam is as long as its vehicles: the cars nose to tail on a loop that just
 * fits them, the bikes spread along it. Laid out again when the window changes
 * width (vw). Any other hour is spread over the usual loop, whatever the width.
 */
export function layTraffic(road: Vehicle[], vw: number) {
  const queue = road.filter((c) => c.wave !== undefined);
  if (!queue.length) return;
  const widths = queue.map((c) => c.el.offsetWidth / vw);
  const total = widths.reduce((sum, w) => sum + w, 0);
  const span = Math.max(1.9, total + GAP * queue.length);
  let x = 0;
  queue.forEach((c, i) => {
    c.x0 = x;
    c.span = span;
    x += widths[i] + (span - total) / queue.length;
  });
  const bikes = road.filter((c) => c.bike);
  bikes.forEach((c, i) => {
    c.x0 = ((i + 0.5) * span) / bikes.length;
    c.span = span;
  });
}

/** how far a vehicle has gone after t seconds: steady, or stop and go, the one in front first */
export function travelled(c: Vehicle, t: number) {
  return c.v * (c.wave === undefined ? t : t - (0.8 * Math.sin(STOP_GO * t + c.wave)) / STOP_GO);
}

/** slowing down, or as good as standing still */
export function brakes(c: Vehicle, t: number) {
  if (c.wave === undefined) return false;
  const a = STOP_GO * t + c.wave;
  return Math.sin(a) < 0.2 && Math.cos(a) > -0.7;
}
