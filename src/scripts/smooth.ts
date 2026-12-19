import Lenis from "lenis";

/**
 * Inertia smooth scrolling (wheel/trackpad). Touch stays native.
 * Lenis drives the real scroll position, so native `scroll` listeners
 * (ride scene, reveal, rev bar) stay in sync with what is on screen.
 * Recreated per page because ClientRouter swaps <html> attributes.
 */
let lenis: Lenis | null = null;
let resolver: ((el: HTMLElement) => number | null) | null = null;

export const getLenis = () => lenis;

/**
 * Milliseconds since the last frame, evened out. Safari rounds frame times to
 * whole milliseconds (17, 17, 16...), and motion computed from those judders.
 * A frame that really took longer still counts in full.
 */
export function frameClock() {
  let last = 0;
  let usual = 1000 / 60;
  return (now: number) => {
    const took = last ? now - last : usual;
    last = now;
    const near = Math.abs(took - usual) < 3;
    usual += (Math.min(took, 50) - usual) * (near ? 0.04 : 0.15);
    return near ? usual : took;
  };
}

/** Lets a page (the ride) map an anchor target to its own scroll position. */
export function setScrollResolver(fn: typeof resolver) {
  resolver = fn;
}

export function initSmooth(): () => void {
  lenis = new Lenis({
    lerp: 0.07,
    wheelMultiplier: 1,
    smoothWheel: true,
    anchors: false, // handled below, so ClientRouter and Lenis don't both act on one click
    stopInertiaOnNavigate: true,
    respectReducedMotion: true,
  });
  const sinceLast = frameClock();
  let time = performance.now();
  let raf = requestAnimationFrame(function tick(now) {
    raf = requestAnimationFrame(tick);
    lenis?.raf((time += sinceLast(now)));
  });
  // Links within this page (#id, /this-page/#id, or /this-page/ itself for its
  // top): scroll with Lenis. Capture phase runs before ClientRouter's handler.
  // The URL is replaced, not pushed: entries the router did not make break Back.
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a[href]");
    if (!(a instanceof HTMLAnchorElement) || a.target === "_blank") return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
    const el = url.hash ? hashTarget(url.hash) : null;
    if (url.hash && !el) return;
    e.preventDefault();
    e.stopPropagation();
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    if (!el) return scrollToY(0);
    scrollToEl(el);
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };
  // A hash typed into the address bar. The browser jumps to the element by
  // itself, which is only right where the page has no resolver of its own; and
  // its history entry has no state, which ClientRouter would ignore on Back.
  const routerState = history.state;
  const onHash = () => {
    if (history.state === null) history.replaceState(routerState, "");
    const el = hashTarget(location.hash);
    const y = el && resolver?.(el);
    if (y != null) scrollToY(y);
  };
  document.addEventListener("click", onClick, true);
  addEventListener("hashchange", onHash);

  return () => {
    document.removeEventListener("click", onClick, true);
    removeEventListener("hashchange", onHash);
    cancelAnimationFrame(raf);
    lenis?.destroy();
    lenis = null;
  };
}

const hashTarget = (hash: string) => document.getElementById(decodeURIComponent(hash.slice(1)));
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Smooth-scroll to a y position; `done` runs when it settles or is interrupted. */
function scrollToY(y: number, done?: () => void) {
  if (lenis) {
    lenis.scrollTo(y, { duration: 0.9, easing: easeInOut, onComplete: () => done?.() });
    // onComplete is skipped if the user interrupts; release the caller anyway
    setTimeout(() => done?.(), 1100);
  } else {
    scrollTo({ top: y, behavior: reduced() ? "auto" : "smooth" });
    setTimeout(() => done?.(), 900);
  }
}

/** Smooth-scroll to an element (or the position a page resolver maps it to). */
export function scrollToEl(el: HTMLElement) {
  const y = resolver?.(el);
  if (y != null) return scrollToY(y);
  if (lenis) lenis.scrollTo(el);
  else el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" });
}
