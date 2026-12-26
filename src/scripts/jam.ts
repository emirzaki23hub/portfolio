/**
 * Kejar senja's traffic jam: where the vehicles stand and how the rider moves among
 * them. Only numbers, no page: senja.ts draws it, and a program can play it to
 * check that there is always a way through (and how hard it is).
 *
 * Metres and seconds, in a frame that crawls along with the jam: there the
 * vehicles stand still and the rider comes past at v, which he never brakes from.
 * Three lanes: 0 the far one, by the pavement, 1, and 2 the near one.
 *
 * The way through comes first: a line that goes from lane to lane, each time a
 * little before something is in its way. Every other metre of road is then filled
 * with vehicles, nose to tail. Each vehicle is on the road once: the same one comes
 * back only when it has long left the picture.
 *
 * Into the back of someone, and that is it: a crash. It is always his own doing: a
 * lane that ends with no way out of it can be seen to end before he goes into it
 * (openTraps). One who turns into a vehicle's side only gets honked at, and stays in
 * his lane. Some of the gaps on the way through are tight ones, as many in every jam:
 * through one of those, and that is a Selap.
 */

export interface Kind {
  id: string;
  /** bumper to bumper, m */
  len: number;
}

export interface Car {
  id: string;
  len: number;
  lane: number;
  /** its tail, m */
  x: number;
  /** a habit of its own, shown as the rider comes near: a bajaj crosses into his lane, an angkot stops */
  trick?: "swerve" | "stop";
  /** swerve: the lane it comes from; stop: how much further on it still is, m */
  from: number;
  /** when the trick began, s; -1 before */
  at: number;
}

export type JamEvent =
  | { type: "selap" } // through a tight gap
  | { type: "honk"; car: Car } // turned into its side
  | { type: "crash"; car: Car } // into the back of it
  | { type: "trick"; car: Car }
  | { type: "out" }; // of the jam: the road is free

export interface JamOptions {
  /** how fast the rider comes past the jam, m/s */
  v: number;
  /** how far he can see in front of him, and how much road the picture shows, m */
  ahead: number;
  view: number;
  /** how long it takes to get through, s */
  seconds: number;
  /** how many of its gaps are tight ones */
  tights?: number;
  /** a little more room in every gap, s: a swipe takes longer than a key */
  ease?: number;
  kinds: Kind[];
  rnd?: () => number;
}

/** the scooter from its middle to its front wheel and to its exhaust, m */
export const FRONT = 0.96;
export const REAR = 0.95;
/** changing lanes takes this long, s */
const CHANGE = 0.26;
/** a press that came too early waits this long for the lane to clear, s */
const PATIENCE = 0.3;
const GAS = 11; // m/s², off the line
/** so long after a change began he is out of the lane he leaves, and in the way of what is in the other, s */
const OUT = CHANGE * (1 - Math.sqrt(0.55));
/** a gap this short (what is left of it after the scooter, in seconds) is a tight one */
const TIGHT = 0.6;
/** so many of them lie on the way through, evenly spread */
export const TIGHTS = 8;
/** between two vehicles of a queue, m: too little for a scooter to get into */
const GAP = 0.9;
const GAP_MAX = 1.8;
/** out of every other lane they wander a little, all together: the jam's stop and go */
const SWAY = 0.2;

const mix = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
/** the whole jam goes a little faster the further he gets: seconds of it in one second */
export const pace = (done: number) => mix(0.9, 1.15, done);

/** The jam, and the way through it (the lane it is in, and from where on that lane is taken). */
export function layJam({ v, view, seconds, kinds, tights = TIGHTS, ease = 0, rnd = Math.random }: JamOptions) {
  const end = v * seconds;
  const cars: Car[] = [];
  const way: { lane: number; until: number }[] = [];
  const spots = new Map<string, [number, number][]>();
  const apart = view / 0.9 + 4;
  const free = (k: Kind, x: number) => (spots.get(k.id) ?? []).every(([a, b]) => x >= b + apart || x + k.len + apart <= a);
  const pick = (x: number, room: number, first: boolean) => {
    const fit = kinds.filter((k) => k.len <= room && free(k, x));
    // those with a habit of their own belong at the head of a queue, where the rider meets them
    const odd = first ? fit.filter((k) => k.id === "bajaj" || k.id === "angkot") : [];
    const from = odd.length && rnd() < 0.45 ? odd : fit;
    return from[Math.floor(rnd() * from.length)] as Kind | undefined;
  };
  const put = (k: Kind, lane: number, x: number) => {
    const list = spots.get(k.id) ?? [];
    list.push([x, x + k.len]);
    spots.set(k.id, list);
    const car: Car = { id: k.id, len: k.len, lane, x, from: 0, at: -1 };
    cars.push(car);
    return car;
  };
  /** a queue in this lane from a (the first one's tail) to b (the last one's nose, or a little before) */
  const queue = (lane: number, a: number, b: number) => {
    const row: [Kind, number][] = [];
    let x = a;
    while (x < b - 1.5) {
      const k = pick(x, b - x, !row.length);
      if (k) {
        row.push([k, x]);
        // taken at once, so that the next one is another
        const list = spots.get(k.id) ?? [];
        list.push([x, x + k.len]);
        spots.set(k.id, list);
        x += k.len + GAP;
      } else x += 1; // all of them are near here already, or none fits: a hole
    }
    if (!row.length) return;
    const [last, lastX] = row[row.length - 1];
    let each = row.length > 1 ? Math.min((b - lastX - last.len) / (row.length - 1), GAP_MAX - GAP) : 0;
    for (const [k] of row) spots.get(k.id)!.pop();
    if (!row.every(([k, at], i) => free(k, at + i * each))) each = 0;
    row.forEach(([k, at], i) => put(k, lane, at + i * each));
  };

  /** the gap he slips through, from the nose of the one he passes to the tail of the one in his way */
  let laid = 0; // of the tight ones
  const opening = (x: number) => {
    const q = x / end;
    const tight = laid < tights && q > 0.1 + (0.82 * laid) / tights;
    if (tight) laid++;
    const s = tight ? mix(0.42, 0.34, q) : mix(1.05, 0.62, q) * (0.95 + 0.3 * rnd());
    return FRONT + REAR + 0.45 + v * (0.1 + s + ease);
  };

  let lane = 1;
  let block = v * 2.1; // the first one in his way,
  let gap = opening(block); // and the room to get past it
  const edge = [v * 1.45, block, v * 1.45]; // from where on each lane is taken
  let side = rnd() < 0.5 ? 0 : 2;
  let next = side;
  while (block < end - v) {
    way.push({ lane, until: block });
    queue(next, edge[next], block - gap);
    edge[lane] = block;
    // and from there on: back to the middle, or out of it to one side or the other
    const then = next === 1 ? (rnd() < 0.55 ? 2 - side : side) : 1;
    if (then !== 1) side = then;
    gap = opening(block);
    // the lane he goes to next has at least one vehicle in it, or he would never have left it
    const small = Math.min(...kinds.map((k) => k.len));
    const room = rnd() < 0.45 ? small + rnd() * 1.2 : 2.7 + rnd() * 2.2;
    block = Math.max(block + v * mix(0.95, 0.6, block / end), edge[then] + room + gap);
    lane = next;
    next = then;
  }
  way.push({ lane, until: Infinity });
  for (const l of [0, 1, 2]) if (l !== lane) queue(l, edge[l], end - v * 0.4);
  openTraps(cars, end, v);
  cars.sort((a, b) => a.x - b.x);
  // the habits: a bajaj at the head of the queue in his way stands in the lane he is about to take
  // until he comes near, and an angkot there has not stopped yet
  way.slice(0, -1).forEach((w, i) => {
    const car = cars.find((c) => c.lane === w.lane && Math.abs(c.x - w.until) < 0.05);
    if (!car) return;
    const to = way[i + 1].lane;
    if (car.id === "bajaj" && rnd() < 0.6) {
      const clear = cars.every((c) => c === car || c.lane !== to || c.x > car.x + car.len + 0.5 || c.x + c.len < car.x - 0.5);
      if (clear) Object.assign(car, { trick: "swerve", from: to });
    } else if (car.id === "angkot") {
      const nextTail = Math.min(...cars.filter((c) => c !== car && c.lane === car.lane && c.x > car.x).map((c) => c.x), Infinity);
      const slip = Math.min(2.2, nextTail - car.x - car.len - 0.5);
      if (slip > 1) Object.assign(car, { trick: "stop", from: slip });
    }
  });
  return { cars, way, end };
}

/**
 * Not every way that opens up is the way through, and a wrong one has to show its end
 * before he takes it: where it goes on for longer than he can see in a second, the
 * vehicle at its end goes, and that is one more way. Worked out on a grid: everywhere he
 * may get to, and how far he can ride on from there with a little time to spare.
 */
function openTraps(cars: Car[], end: number, v: number) {
  const STEP = 0.2;
  const n = Math.ceil((end + 8) / STEP);
  const cells = (s: number) => Math.ceil((s * v) / STEP);
  const [out, turn, seen] = [cells(OUT), cells(CHANGE), cells(1)];
  /** where his middle can be in each lane, with this much room to spare in front and behind */
  const room = (spare: number) =>
    [0, 1, 2].map((l) => {
      const row = new Uint8Array(n + 1).fill(1);
      for (const c of cars) {
        if (c.lane !== l) continue;
        const a = Math.max(0, Math.floor((c.x - FRONT - spare) / STEP) + 1);
        const b = Math.min(n, Math.ceil((c.x + c.len + REAR + spare) / STEP) - 1);
        row.fill(0, a, b + 1);
      }
      return row;
    });
  const turns = (row: Uint8Array[], l: number, to: number, i: number) => i + turn <= n && row[l][i + out] && row[to][i] && row[to][i + turn];
  const beside = [[1], [0, 2], [1]];
  for (let round = 0; round < 90; round++) {
    const sure = room(0.25 + 0.1 * v);
    const far = [0, 1, 2].map(() => new Int32Array(n + 1).fill(-1)); // how far he gets from here,
    const last = [0, 1, 2].map(() => new Uint8Array(n + 1)); // and in which lane that is
    for (let i = n; i >= 0; i--)
      for (const l of [0, 1, 2]) {
        if (!sure[l][i]) continue;
        [far[l][i], last[l][i]] = i < n && sure[l][i + 1] ? [far[l][i + 1], last[l][i + 1]] : [i, l];
        for (const to of beside[l]) if (turns(sure, l, to, i) && far[to][i + turn] > far[l][i]) [far[l][i], last[l][i]] = [far[to][i + turn], last[to][i + turn]];
      }
    const may = room(-0.1);
    const got = [0, 1, 2].map(() => new Uint8Array(n + 1));
    got[1][0] = 1;
    let trap: Car | undefined;
    for (let i = 0; i < n && !trap; i++)
      for (const l of [0, 1, 2]) {
        if (!got[l][i]) continue;
        if (may[l][i + 1]) got[l][i + 1] = 1;
        for (const to of beside[l]) if (turns(may, l, to, i)) got[to][i + turn] = 1;
        if (trap || far[l][i] < 0 || far[l][i] === n || far[l][i] - i <= seen) continue;
        trap = cars.filter((c) => c.lane === last[l][i] && c.x > far[l][i] * STEP).reduce<Car | undefined>((a, c) => (a && a.x < c.x ? a : c), undefined);
      }
    if (!trap) return;
    cars.splice(cars.indexOf(trap), 1);
  }
}

export type Jam = ReturnType<typeof playJam>;

const SWERVE_S = 0.55;
const smooth = (t: number) => t * t * (3 - 2 * t);

export function playJam(o: JamOptions) {
  const { cars, way, end } = layJam(o);
  const { v, ease = 0 } = o;
  /** his middle, m; his lane (the one he is going to, if he is changing) and where he is between them */
  const rider = { x: 0, u: 0, lane: 1, y: 1, from: 1, change: 1 };
  let t = 0;
  let over = false; // out of the jam, or into someone
  const asked: { to: 1 | -1; at: number }[] = [];
  /** the first vehicle that is not far behind him yet */
  let tailEnd = 0;

  /** the lane a vehicle is in, between two while it crosses */
  const laneOf = (c: Car) => {
    if (c.trick !== "swerve") return c.lane;
    if (c.at < 0) return c.from;
    return c.from + (c.lane - c.from) * smooth(Math.min(1, (t - c.at) / SWERVE_S));
  };
  /** its tail now, m */
  const tailOf = (c: Car) => {
    const sway = SWAY * Math.sin(0.9 * t + 0.35 * c.x + 2 * c.lane);
    if (c.trick !== "stop") return c.x + sway;
    const left = c.at < 0 ? c.from : c.from * (1 - smooth(Math.min(1, (t - c.at) / 0.9)));
    return c.x + sway + left;
  };
  const inLane = (c: Car, lane: number) => Math.abs(laneOf(c) - lane) < 0.56;
  /** the vehicles near him, those he may meet */
  const near = function* (reach: number) {
    for (let i = tailEnd; i < cars.length; i++) {
      if (cars[i].x > rider.x + reach) return;
      yield cars[i];
    }
  };
  /** what is beside him in that lane */
  const beside = (lane: number) => {
    for (const c of near(6)) {
      const a = tailOf(c);
      if (inLane(c, lane) && a < rider.x + FRONT + 0.1 && a + c.len > rider.x - REAR - 0.15) return c;
    }
    return null;
  };
  /** the next vehicle in a lane, and how far its tail is from his front wheel */
  const next = (lane: number) => {
    let car: Car | null = null;
    let gap = Infinity;
    for (const c of near(o.ahead + 14)) {
      const d = tailOf(c) - rider.x - FRONT;
      if (d > -0.6 && d < gap && inLane(c, lane)) [car, gap] = [c, d];
    }
    return { car, gap };
  };

  /** how long the gap is that he goes through into that lane: up to the one in his way, from the one behind him there */
  const gapInto = (lane: number) => {
    let behind = Infinity;
    for (const c of near(4)) {
      const d = rider.x - REAR - tailOf(c) - c.len;
      if (d > -0.2 && d < behind && inLane(c, lane)) behind = d;
    }
    return next(rider.lane).gap + behind;
  };

  const step = (dt: number): JamEvent[] => {
    const out: JamEvent[] = [];
    if (over) return out;
    t += dt;
    while (tailEnd < cars.length && cars[tailEnd].x + cars[tailEnd].len + 4 < rider.x - REAR) tailEnd++;

    // the habits show as he comes near, while there is time to do something about it
    for (const c of near(o.ahead + 4)) {
      if (!c.trick || c.at >= 0) continue;
      const d = c.x - rider.x - FRONT;
      if (d < Math.min(o.ahead - 1.2, v * 1.5)) {
        c.at = t;
        out.push({ type: "trick", car: c });
      }
    }

    // changing lanes: at once if there is room, or as soon as there is
    if (rider.change >= 1 && asked.length) {
      const { to, at } = asked[0];
      const lane = rider.lane + to;
      const side = lane < 0 || lane > 2 ? undefined : beside(lane);
      if (side === undefined) asked.shift();
      else if (side === null) {
        if (gapInto(lane) < 0.45 + v * (TIGHT + ease)) out.push({ type: "selap" });
        asked.shift();
        rider.from = rider.lane;
        rider.lane = lane;
        rider.change = 0;
        if (asked.length) asked[0].at = t; // two presses, two lanes: the second one waits its turn
      } else if (t - at > PATIENCE) {
        asked.length = 0;
        out.push({ type: "honk", car: side });
      }
    }
    if (rider.change < 1) {
      rider.change = Math.min(1, rider.change + dt / CHANGE);
      rider.y = rider.from + (rider.lane - rider.from) * (1 - (1 - rider.change) ** 2);
    }

    rider.u = Math.min(v, rider.u + GAS * dt);
    rider.x += rider.u * dt;
    const { car, gap } = next(Math.abs(rider.y - rider.lane) < 0.55 ? rider.lane : rider.from);
    if (car && gap <= 0) {
      rider.x += gap; // his wheel at its bumper
      rider.u = 0;
      over = true;
      out.push({ type: "crash", car });
    } else if (rider.x >= end) {
      over = true;
      out.push({ type: "out" });
    }
    return out;
  };

  return {
    cars,
    way,
    end,
    rider,
    step,
    laneOf,
    tailOf,
    beside,
    next,
    /** up: -1, down: 1 */
    press(to: 1 | -1) {
      if (asked.length < 2) asked.push({ to, at: t });
    },
    get t() {
      return t;
    },
    get over() {
      return over;
    },
    /** 0 at the lights, 1 out of the jam */
    get done() {
      return Math.min(1, rider.x / end);
    },
  };
}
