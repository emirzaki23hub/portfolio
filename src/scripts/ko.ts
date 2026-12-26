/**
 * Tanding's beaten bosses, remembered between visits, and their marks on the page:
 * everything about a boss (its card, itself on the ride's stage) is [data-boss].
 * Apart from the game (fight.ts), which only loads once a fight is picked.
 */
const KEY = "ez-ko";
const down = new Set<string>();
let read = false;

export function beaten(): Set<string> {
  if (!read) {
    read = true;
    try {
      for (const id of JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]) down.add(id);
    } catch {}
  }
  return down;
}

/** Beaten bosses lie down (.is-ko) under a K.O. stamp, and are counted. */
export function markBeaten() {
  const ko = beaten();
  const all = new Set<string>();
  for (const el of document.querySelectorAll<HTMLElement>("[data-boss]")) {
    const id = el.dataset.boss ?? "";
    all.add(id);
    el.classList.toggle("is-ko", ko.has(id));
    for (const stamp of el.querySelectorAll<HTMLElement>("[data-ko]")) stamp.hidden = !ko.has(id);
  }
  const n = [...all].filter((id) => ko.has(id)).length;
  for (const el of document.querySelectorAll("[data-ko-count]")) el.textContent = `${n} of ${all.size} down`;
}

export function beat(id: string) {
  beaten().add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...down]));
  } catch {}
  markBeaten();
}
