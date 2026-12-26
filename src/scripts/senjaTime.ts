/**
 * How Kejar senja went (senja.ts): the seconds of sun left at the finish, below 0 after
 * sunset. The best one stays for the next visit, at its stop (app.ts), and this visit's
 * is on the trip card (ride.ts).
 */
const BEST = "ez-senja-best"; // in localStorage
const VISIT = "ez-senja"; // in sessionStorage

const read = (box: () => Storage, key: string): number | null => {
  try {
    const v = box().getItem(key);
    return v !== null && v !== "" && Number.isFinite(+v) ? +v : null;
  } catch {
    return null; // storage is off
  }
};
const write = (box: () => Storage, key: string, v: number) => {
  try {
    box().setItem(key, String(v));
  } catch {}
};

export const bestLeft = () => read(() => localStorage, BEST);
export const leftThisVisit = () => read(() => sessionStorage, VISIT);

/** Keeps a ride to the finish; returns the best so far, this one included. */
export function keepLeft(left: number): number {
  const best = Math.max(left, bestLeft() ?? -Infinity);
  write(() => localStorage, BEST, best);
  write(() => sessionStorage, VISIT, Math.max(left, leftThisVisit() ?? -Infinity));
  return best;
}

/** "12 s", whichever side of the sunset */
export const seconds = (left: number) => (Math.abs(left) < 1 ? "less than a second" : `${Math.floor(Math.abs(left))} s`);
/** "12 s before sunset" */
export const sunsetWords = (left: number) => `${seconds(left)} ${left < 0 ? "after" : "before"} sunset`;
