/**
 * Runs fn once the page has loaded and has nothing better to do, so that it does not hold up the
 * first view; returns the way to call it off. (Safari has no requestIdleCallback: there it is
 * simply a moment later.)
 */
export function whenQuiet(fn: () => void, timeout = 4000): () => void {
  let off = () => {};
  const idle = () => {
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(fn, { timeout });
      off = () => cancelIdleCallback(id);
    } else {
      const id = setTimeout(fn, 300);
      off = () => clearTimeout(id);
    }
  };
  if (document.readyState === "complete") idle();
  else {
    addEventListener("load", idle, { once: true });
    off = () => removeEventListener("load", idle);
  }
  return () => off();
}
