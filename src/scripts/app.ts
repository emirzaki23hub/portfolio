/**
 * One module for all client behaviour. Astro bundles it once; per-page setup
 * runs on `astro:page-load` (initial load + every ClientRouter navigation) and
 * is torn down on `astro:before-swap`, so listeners never pile up.
 */

import gameCss from "@/styles/tanding.css?url";
import { initRide } from "./ride";
import { markBeaten } from "./ko";
import { getLenis, initSmooth } from "./smooth";
import { initWeather } from "./weather";
import { initPalette } from "./palette";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Cleanup = () => void;
let cleanups: Cleanup[] = [];

/* ---------------- Garage-door page transition ---------------- */

const DOOR_MS = 550;

function curtain() {
  return document.getElementById("curtain");
}

function waitForDoor(el: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const panel = el.querySelector(".curtain-panel");
    const done = () => resolve();
    panel?.addEventListener("transitionend", done, { once: true });
    setTimeout(done, DOOR_MS + 100); // in case transitionend never fires
  });
}

document.addEventListener("astro:before-preparation", (event) => {
  const el = curtain();
  if (!el || reducedMotion()) return;
  // Same-page hash jumps should not close the doors.
  if (event.to.pathname === event.from.pathname) return;

  // The intro animation's fill would override the closed state.
  document.documentElement.classList.remove("intro");
  const originalLoader = event.loader;
  event.loader = async () => {
    el.classList.add("is-closed");
    await Promise.all([waitForDoor(el), originalLoader()]);
  };
});

document.addEventListener("astro:after-swap", () => {
  const el = curtain();
  if (!el?.classList.contains("is-closed")) return;
  // Let the new page paint under the closed doors, then lift them.
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("is-closed")));
});

/* ---------------- Scroll reveal ---------------- */

function initReveal(): Cleanup {
  const items = document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-in)");
  if (!("IntersectionObserver" in window) || reducedMotion()) {
    items.forEach((el) => el.classList.add("is-in"));
    return () => {};
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.05 }
  );
  items.forEach((el) => io.observe(el));
  return () => io.disconnect();
}

/* ---------------- Rev bar fallback (no scroll timelines) ---------------- */

function initRevFallback(): Cleanup {
  if (CSS.supports("animation-timeline: scroll()")) return () => {};
  const bar = document.querySelector<HTMLElement>("[data-rev]");
  if (!bar) return () => {};
  let frame = 0;
  const update = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty("--progress", String(max > 0 ? scrollY / max : 0));
  };
  const onScroll = () => {
    frame ||= requestAnimationFrame(update);
  };
  update();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll, { passive: true });
  return () => {
    removeEventListener("scroll", onScroll);
    removeEventListener("resize", onScroll);
    cancelAnimationFrame(frame);
  };
}

/* ---------------- Jakarta clock ---------------- */

function initClock(): Cleanup {
  const nodes = document.querySelectorAll<HTMLElement | SVGElement>("[data-clock]");
  if (!nodes.length) return () => {};
  const opts = { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false } as const;
  const long = new Intl.DateTimeFormat("en-GB", { ...opts, second: "2-digit" });
  const short = new Intl.DateTimeFormat("en-GB", opts);
  const tick = () => {
    const now = new Date();
    nodes.forEach((n) => {
      n.textContent = (n.dataset.clockFormat === "short" ? short : long).format(now);
      if (n instanceof HTMLTimeElement) n.dateTime = now.toISOString();
    });
  };
  tick();
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}

/* ---------------- Copy email ---------------- */

function initCopy(): Cleanup {
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-copy]");
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const onClick = async (e: Event) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const label = btn.querySelector<HTMLElement>("[data-copy-label]");
    const status = btn.querySelector<HTMLElement>("[data-copy-status]");
    const original = label?.dataset.original ?? label?.textContent ?? "";
    if (label) label.dataset.original = original;
    let ok = true;
    try {
      await navigator.clipboard.writeText(btn.dataset.copy ?? "");
    } catch {
      ok = false;
    }
    if (label) label.textContent = ok ? "Copied" : "Copy failed";
    if (status) status.textContent = ok ? "Email copied to clipboard" : "Could not copy email";
    const t = setTimeout(() => {
      if (label) label.textContent = original;
      if (status) status.textContent = "";
    }, 2000);
    timers.add(t);
  };
  buttons.forEach((b) => b.addEventListener("click", onClick));
  return () => {
    buttons.forEach((b) => b.removeEventListener("click", onClick));
    timers.forEach(clearTimeout);
  };
}

/* ---------------- Mobile menu ---------------- */

function initMenu(): Cleanup {
  const toggle = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  const menu = document.querySelector<HTMLElement>("[data-menu]");
  const label = document.querySelector<HTMLElement>("[data-menu-label]");
  if (!toggle || !menu) return () => {};
  const set = (open: boolean) => {
    toggle.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
    if (label) label.textContent = open ? "Close" : "Menu";
  };
  const onToggle = () => set(toggle.getAttribute("aria-expanded") !== "true");
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && !menu.hidden) {
      set(false);
      toggle.focus();
    }
  };
  const onLink = (e: Event) => {
    if ((e.target as HTMLElement).closest("a")) set(false);
  };
  toggle.addEventListener("click", onToggle);
  menu.addEventListener("click", onLink);
  document.addEventListener("keydown", onKey);
  return () => {
    toggle.removeEventListener("click", onToggle);
    menu.removeEventListener("click", onLink);
    document.removeEventListener("keydown", onKey);
  };
}

/* ---------------- Work filter ---------------- */

function initFilter(): Cleanup {
  const group = document.querySelector<HTMLElement>("[data-filter]");
  if (!group) return () => {};
  const buttons = group.querySelectorAll<HTMLButtonElement>("[data-filter-value]");
  const status = group.querySelector<HTMLElement>("[data-filter-status]");
  const items = document.querySelectorAll<HTMLElement>("[data-category]");
  const apply = (value: string) => {
    let shown = 0;
    items.forEach((item) => {
      const match = value === "all" || item.dataset.category === value;
      item.hidden = !match;
      if (match) shown++;
    });
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filterValue === value)));
    if (status) status.textContent = `${shown} project${shown === 1 ? "" : "s"}`;
  };
  const onClick = (e: Event) => apply((e.currentTarget as HTMLButtonElement).dataset.filterValue ?? "all");
  buttons.forEach((b) => b.addEventListener("click", onClick));
  apply("all");
  return () => buttons.forEach((b) => b.removeEventListener("click", onClick));
}

/* ---------------- Tanding: the fighting game, on its page or over the ride ---------------- */

function initTanding(): Cleanup {
  markBeaten();
  const dlg = document.querySelector<HTMLDialogElement>("[data-tanding]");
  const load = () => import("./fight");
  let off: Cleanup | undefined;
  let gone = false;
  if (!dlg) {
    // its own page (/tanding/): the game at once
    if (!document.querySelector("[data-arena]")) return () => {};
    load().then((m) => {
      if (!gone) off = m.initFight();
    });
    return () => {
      gone = true;
      off?.();
    };
  }

  // On the ride: picking a boss at the Tanding stop (its card, or itself on the stage) starts
  // its fight right here, over the scene, which waits where it was. The game's code and styles
  // load as its stop comes into view. Without JS a pick goes to the boss's story on /tanding/.
  const pickOf = (e: Event) => (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[data-fight]") ?? null;
  const cards = document.querySelectorAll<HTMLAnchorElement>("a.pick[data-fight]");
  cards.forEach((a) => a.setAttribute("aria-haspopup", "dialog"));
  let css: Promise<void> | undefined;
  const styles = () =>
    (css ??= new Promise((ok, no) => {
      const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: gameCss, onload: () => ok(), onerror: no });
      document.head.append(link);
    }));
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    near.disconnect();
    Promise.all([styles(), load()]).catch(() => {}); // a pick asks again, and says so if it fails
  });
  if (cards[0]) near.observe(cards[0]);
  let back: HTMLElement | null = null;
  /** the dialog scrolls itself (never the page under it), clear of the bar that stays at its top */
  const reveal = (el: HTMLElement) => {
    let top = 0; // where it lies in the dialog, whatever its opening animation has moved so far
    for (let n: HTMLElement | null = el; n && n !== dlg; n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
    const bar = dlg.querySelector<HTMLElement>("[data-tanding-bar]");
    const stuck = bar && getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0; // on a phone's side it scrolls away
    dlg.scrollTo({ top: Math.max(0, top - stuck - 12), behavior: reducedMotion() ? "auto" : "smooth" });
  };
  const open = async (pick: HTMLAnchorElement) => {
    // not there (offline, or a newer build is live): the boss's page instead
    const away = () => location.assign(pick.href);
    try {
      await styles();
    } catch {
      return away();
    }
    if (gone || dlg.open) return;
    const id = pick.dataset.fight ?? "";
    // from the stage too, the way back is the boss's card
    back = [...cards].find((a) => a.dataset.fight === id) ?? null;
    getLenis()?.stop();
    document.documentElement.classList.add("is-held"); // the ride holds still (ride.ts) and cannot scroll
    const arena = dlg.querySelector<HTMLElement>("[data-arena]");
    if (arena) arena.hidden = false; // its frame at once; the fight as soon as its code is here
    dlg.showModal();
    dlg.scrollTop = 0;
    load().then((m) => {
      if (!gone && dlg.open && !off) off = m.initFight({ root: dlg, reveal, first: id, leave: shut });
    }, away);
  };
  /** the ride free again: now, not at the close event (it comes later), so a scroll right after works */
  const release = () => {
    off?.();
    off = undefined;
    document.documentElement.classList.remove("is-held");
    getLenis()?.start();
  };
  const onClose = () => {
    release();
    if (back?.isConnected) back.focus({ preventScroll: true });
    back = null;
  };
  const shut = () => {
    if (!dlg.open) return;
    dlg.close();
    release();
  };
  // capture on window: before smooth.ts (same-page links) and the router (other pages) act
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (dlg.open) {
      // a link from the game (a case study, the ride's start): the dialog goes first
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !dlg.contains(a)) return;
      back = null;
      return shut();
    }
    const pick = pickOf(e);
    if (!pick) return;
    e.preventDefault();
    open(pick);
  };
  const closer = dlg.querySelector("[data-tanding-close]");
  window.addEventListener("click", onClick, true);
  closer?.addEventListener("click", shut);
  dlg.addEventListener("close", onClose);
  return () => {
    gone = true;
    window.removeEventListener("click", onClick, true);
    near.disconnect();
    closer?.removeEventListener("click", shut);
    dlg.removeEventListener("close", onClose);
    shut(); // leaving the page with the game open (a link in it): the next page starts free
  };
}

/* ---------------- Lifecycle ---------------- */

document.addEventListener("astro:page-load", () => {
  cleanups = [initSmooth(), initReveal(), initRevFallback(), initClock(), initCopy(), initMenu(), initFilter(), initWeather(), initPalette(), initRide(), initTanding()];
});

document.addEventListener("astro:before-swap", () => {
  cleanups.forEach((fn) => fn());
  cleanups = [];
});
