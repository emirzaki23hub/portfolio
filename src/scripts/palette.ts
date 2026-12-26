/**
 * The command palette (Palette.astro): Ctrl+K or Cmd+K, or the search button
 * in the header. Type to filter, arrow keys to choose, Enter to go, Esc to close.
 * Focus stays in the input; the chosen option is announced through
 * aria-activedescendant.
 */

import { getLenis } from "./smooth";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function initPalette(): () => void {
  const dlg = document.querySelector<HTMLDialogElement>("[data-palette]");
  const input = dlg?.querySelector<HTMLInputElement>("[data-pal-input]");
  const list = dlg?.querySelector<HTMLElement>("[data-pal-list]");
  if (!dlg || !input || !list) return () => {};
  const options = [...list.querySelectorAll<HTMLElement>("[role=option]")];
  const groups = [...list.querySelectorAll<HTMLElement>("[role=group]")];
  const empty = dlg.querySelector<HTMLElement>("[data-pal-empty]");
  const status = dlg.querySelector<HTMLElement>("[data-pal-status]");
  const openers = [...document.querySelectorAll<HTMLButtonElement>("[data-pal-open]")];
  // the shortcut as this keyboard writes it
  if (/Mac|iPhone|iPad/.test(navigator.userAgent))
    document.querySelectorAll("[data-pal-keys]").forEach((k) => (k.textContent = "⌘K"));
  const words = options.map((o) => norm(`${o.textContent} ${o.dataset.keys ?? ""}`));
  let shown = options;
  let cur = -1;
  let statusTimer = 0;
  let closeTimer = 0;

  const select = (k: number, scroll = true) => {
    if (cur >= 0) shown[cur]?.setAttribute("aria-selected", "false");
    cur = shown.length ? (k + shown.length) % shown.length : -1;
    const o = shown[cur];
    if (!o) return input.removeAttribute("aria-activedescendant");
    o.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", o.id);
    if (scroll) o.scrollIntoView({ block: "nearest" });
  };

  const filter = () => {
    const q = norm(input.value).split(/\s+/).filter(Boolean);
    if (cur >= 0) shown[cur]?.setAttribute("aria-selected", "false");
    cur = -1;
    shown = options.filter((o, i) => {
      const ok = q.every((t) => words[i].includes(t));
      o.hidden = !ok;
      return ok;
    });
    groups.forEach((g) => (g.hidden = !g.querySelector("[role=option]:not([hidden])")));
    if (empty) empty.hidden = shown.length > 0;
    list.scrollTop = 0;
    select(0, false);
    // say how many, once the typing settles
    clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      if (status) status.textContent = shown.length ? `${shown.length} result${shown.length === 1 ? "" : "s"}` : "Nothing found.";
    }, 500);
  };

  const open = () => {
    if (dlg.open) return;
    clearTimeout(closeTimer);
    input.value = "";
    filter();
    clearTimeout(statusTimer); // the count is for typing, not for opening
    if (status) status.textContent = "";
    getLenis()?.stop();
    dlg.showModal();
    input.focus();
  };
  const close = () => {
    if (!dlg.open) return;
    dlg.close();
    getLenis()?.start(); // now, not at the close event: a jump right after must scroll
  };
  const onClose = () => {
    clearTimeout(closeTimer);
    getLenis()?.start();
  };

  const go = async (o: HTMLElement) => {
    const email = o.dataset.copy;
    if (email) {
      const hint = o.querySelector<HTMLElement>("[data-pal-hint]");
      let ok = true;
      try {
        await navigator.clipboard.writeText(email);
      } catch {
        ok = false;
      }
      if (status) status.textContent = ok ? "Email copied to clipboard" : "Could not copy the email";
      if (hint) hint.textContent = ok ? "Copied ✓" : email;
      closeTimer = window.setTimeout(() => {
        if (hint) hint.textContent = email;
        if (ok) close();
      }, 900);
      return;
    }
    const href = o.dataset.href;
    if (!href) return;
    close();
    // a real link, so the router, the ride and the browser treat it as one
    const a = document.createElement("a");
    a.href = href;
    if (o.dataset.external !== undefined) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    if (o.dataset.download) a.download = o.dataset.download;
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
  };

  const onInputKey = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      select(cur + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Home" && e.ctrlKey) {
      e.preventDefault();
      select(0);
    } else if (e.key === "End" && e.ctrlKey) {
      e.preventDefault();
      select(shown.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const o = shown[cur];
      if (o) go(o);
    }
  };
  const onDocKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (dlg.open) close();
      else if (!document.querySelector("dialog[open]")) open(); // not over a game
    }
  };
  // the backdrop is the dialog itself: the box inside fills the rest
  const onDlgClick = (e: MouseEvent) => {
    if (e.target === dlg) return close();
    const o = (e.target as Element).closest<HTMLElement>("[role=option]");
    if (o) go(o);
  };
  const onHover = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const o = (e.target as Element).closest<HTMLElement>("[role=option]");
    const k = o ? shown.indexOf(o) : -1;
    if (k >= 0 && k !== cur) select(k, false);
  };
  // keep the focus (and the keyboard on a phone) in the input
  const onPress = (e: MouseEvent) => {
    if ((e.target as Element).closest("[role=option]")) e.preventDefault();
  };

  input.addEventListener("input", filter);
  input.addEventListener("keydown", onInputKey);
  dlg.addEventListener("click", onDlgClick);
  dlg.addEventListener("close", onClose);
  list.addEventListener("pointermove", onHover);
  list.addEventListener("mousedown", onPress);
  openers.forEach((b) => b.addEventListener("click", open));
  document.addEventListener("keydown", onDocKey);

  return () => {
    clearTimeout(statusTimer);
    clearTimeout(closeTimer);
    close();
    input.removeEventListener("input", filter);
    input.removeEventListener("keydown", onInputKey);
    dlg.removeEventListener("click", onDlgClick);
    dlg.removeEventListener("close", onClose);
    list.removeEventListener("pointermove", onHover);
    list.removeEventListener("mousedown", onPress);
    openers.forEach((b) => b.removeEventListener("click", open));
    document.removeEventListener("keydown", onDocKey);
  };
}
