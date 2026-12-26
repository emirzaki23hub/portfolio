/**
 * How far someone is in Tanding, remembered between visits, and what shows it on the page:
 * everything about a level (its card, itself on the ride's stage) is [data-boss], with the
 * level to beat before it in data-after; what a level gives is [data-gear]. Apart from the
 * game (fight.ts), which only loads once a fight is near.
 */
const KEY = "ez-ko";
const down = new Set<string>();
let read = false;
/** the win that has just unlocked the next level, until the page has shown it */
let fresh = "";

export function beaten(): ReadonlySet<string> {
  if (!read) {
    read = true;
    try {
      for (const id of JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]) down.add(id);
    } catch {}
  }
  return down;
}

/** Beaten ones lie down (.is-ko), the next one waits (.is-next), the others are locked (.is-locked). */
export function mark() {
  const ko = beaten();
  const all = new Set<string>();
  for (const el of document.querySelectorAll<HTMLElement>("[data-boss]")) {
    const id = el.dataset.boss ?? "";
    const locked = !ko.has(id) && !!el.dataset.after && !ko.has(el.dataset.after);
    all.add(id);
    el.classList.toggle("is-ko", ko.has(id));
    el.classList.toggle("is-locked", locked);
    el.classList.toggle("is-next", !ko.has(id) && !locked);
    if (el.matches("a:not([aria-hidden])")) el.setAttribute("aria-disabled", String(locked));
    for (const btn of el.querySelectorAll<HTMLButtonElement>("button[data-fight]")) btn.disabled = locked;
  }
  for (const el of document.querySelectorAll<HTMLElement>("[data-gear]")) el.classList.toggle("is-won", ko.has(el.dataset.gear ?? ""));
  const n = [...all].filter((id) => ko.has(id)).length;
  const words = n && n === all.size ? "All five beaten" : `${n} of ${all.size} beaten`;
  for (const el of document.querySelectorAll("[data-ko-count]")) if (el.textContent !== words) el.textContent = words;
}

/** Back at the levels after a win: the one it opened shows itself, and what it gave turns to gold (boss.css). */
export function showOpened() {
  if (!fresh) return;
  const els = document.querySelectorAll(`[data-after="${fresh}"], [data-gear="${fresh}"]`);
  fresh = "";
  els.forEach((el) => el.classList.add("is-fresh"));
  setTimeout(() => els.forEach((el) => el.classList.remove("is-fresh")), 1500);
}

const keep = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...down]));
  } catch {}
  mark();
};
export function beat(id: string) {
  if (!beaten().has(id)) fresh = id;
  down.add(id);
  keep();
}
/** all locked again, but for the first */
export function startOver() {
  down.clear();
  fresh = "";
  keep();
}
