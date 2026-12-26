/**
 * Shares a line and a link: with the system's own sheet, or else copied. The button
 * says what happened, and so does say(), for screen readers.
 */
export async function share(btn: HTMLButtonElement, text: string, url: string, say: (text: string) => void) {
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, text, url });
      return;
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
    }
  }
  const label = (btn.dataset.label ??= btn.textContent ?? "");
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    btn.textContent = "Link copied ✓";
    say("Link copied.");
    window.setTimeout(() => (btn.textContent = label), 2200);
  } catch {
    btn.textContent = location.host; // could not copy: at least show where to go
    say(`Copy this link: ${url}`);
  }
}
