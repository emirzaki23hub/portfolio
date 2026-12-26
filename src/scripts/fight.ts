/**
 * Tanding on the page: a small fighting game in five levels (src/lib/levels.ts), each
 * locked until the one before it is beaten, each win giving something for the next. Here is
 * what is seen and pressed: the picture on a 320 × 180 canvas scaled up crisp, the readouts,
 * the keys and the touch pad, the pause, and the panel after a fight. The rules are in
 * match.ts, the art in fightArt.ts, what is beaten in progress.ts. No sound, and nothing
 * that flashes. Loaded as a fight comes near (app.ts).
 */
import { levels, type GearId, type Level, type LevelId } from "../lib/levels";
import { drawBackdrop, drawDark, drawEmir, drawFoe, drawGlow, drawPrize, drawShot, drawWater, pixText, type View } from "./fightArt";
import { FLOOR, STEP, W, createMatch, type Fighter, type Match, type Shot } from "./match";
import { beat, beaten, showOpened, startOver } from "./progress";
import { share } from "./share";

type Cleanup = () => void;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** what runs over the floor goes behind them, what flies in front */
const LOW: Shot["kind"][] = ["wave", "angkot", "scooter", "ring", "spark"];
/** how high they are drawn over their feet, for the "!" */
const HEAD: Record<LevelId, number> = { nyamuk: 34, macet: 58, banjir: 54, gelap: 60, senin: 60 };

/* --------------------------------------------------------- the picture */

function draw(c: CanvasRenderingContext2D, backdrop: HTMLCanvasElement, m: Match, level: Level, gear: ReadonlySet<GearId>) {
  const { p, b } = m;
  const id = level.id;
  const view = (f: Fighter): View => ({ x: f.x, y: f.y, f: f.face, pose: m.poseOf(f), t: f.t, time: m.clock, stack: m.stack });
  const [me, foe] = [view(p), view(b)];
  c.setTransform(1, 0, 0, 1, m.shake > 0 ? Math.round(Math.random() * 4 - 2) : 0, 0);
  c.drawImage(backdrop, 0, 0);
  c.fillStyle = "rgba(10, 4, 16, 0.35)";
  for (const f of [b, p]) {
    if (f.st === "away") continue;
    const w = Math.max(6, f.bw - (FLOOR - f.y) * 0.3);
    c.fillRect(Math.round(f.x - w / 2), FLOOR - 1, Math.round(w), 3);
  }
  for (const s of m.shots) if (LOW.includes(s.kind)) drawShot(c, s, p.face);
  drawFoe(c, id, foe);
  // a moment after a hit he cannot be hit again: he shows it see-through (steady, no blinking)
  c.globalAlpha = p.inv > 0 && p.st !== "ko" && p.st !== "win" ? 0.65 : 1;
  drawEmir(c, me, gear);
  c.globalAlpha = 1;
  for (const s of m.shots) if (!LOW.includes(s.kind)) drawShot(c, s, p.face);
  if (id === "banjir") drawWater(c, m.clock);
  if (m.dark > 0) {
    drawDark(c, m.dark, Math.round(p.x + p.face * 6), Math.round(p.y) - 42, p.face, gear.has("senter"));
    // what shines by itself: sparks, and its eyes as it gets ready to strike
    for (const s of m.shots) if (s.kind === "spark" || s.kind === "horn") drawShot(c, s, p.face);
    drawGlow(c, foe, m.dark * (b.st === "atk" ? 1 : 0.35));
  }
  if (p.st === "win") drawPrize(c, level.reward.id, me);
  for (const bit of m.bits) {
    c.globalAlpha = clamp((1 - bit.t / bit.life) * 1.6, 0, 1);
    c.fillStyle = bit.color;
    c.fillRect(Math.round(bit.x), Math.round(bit.y), bit.s, bit.s);
  }
  c.globalAlpha = 1;
  if (m.tell) pixText(c, "!", Math.round(b.x) - 3, Math.round(b.y) - (b.st === "away" && id === "banjir" ? 30 : id === "macet" ? HEAD.macet - (3 - m.stack) * 17 : HEAD[id]) - 12, "#ffb45e", 2);
  c.setTransform(1, 0, 0, 1, 0, 0);
}

/* ------------------------------------------------------------ the page */

const KEYS: Record<string, string> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up", Space: "up", ArrowDown: "down", KeyS: "down",
  KeyJ: "punch", KeyZ: "punch", KeyK: "kick", KeyX: "kick", KeyL: "horn", KeyC: "horn",
};

export interface FightOptions {
  /** where the game is: its page, or the dialog over the ride */
  root?: Document | HTMLElement;
  /** brings a part into view; by default the page scrolls to it (a dialog scrolls itself instead) */
  reveal?: (el: HTMLElement) => void;
  /** the level to play at once: the one picked at its stop on the ride */
  first?: string;
  /** "All levels" where they are not listed here: back to their stop, on this one's card */
  leave?: (level: LevelId) => void;
}

export function initFight({ root = document, reveal, first, leave }: FightOptions = {}): Cleanup {
  const arena = root.querySelector<HTMLElement>("[data-arena]");
  const canvas = arena?.querySelector<HTMLCanvasElement>("[data-fight-canvas]");
  const ctx = canvas?.getContext("2d");
  const result = root.querySelector<HTMLElement>("[data-result]");
  if (!arena || !canvas || !ctx || !result) return () => {};
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const list = root.querySelector<HTMLElement>("[data-levels]");
  /** as before a fight (the list again), whatever was showing when the game last stopped */
  const reset = () => {
    arena.hidden = result.hidden = true;
    if (list) list.hidden = false;
  };
  reset();
  const bring = (el: HTMLElement) => (reveal ? reveal(el) : el.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" }));
  /** focus that scrolls the way the game is shown: the page by itself, a dialog through reveal */
  const focusOn = (el: HTMLElement | null | undefined, shown: HTMLElement | null | undefined = el) => {
    if (!el) return;
    el.focus({ preventScroll: true });
    if (shown) bring(shown);
  };
  const $ = <T extends HTMLElement>(sel: string, from: ParentNode = arena) => from.querySelector<T>(sel)!;
  const bars = [$("[data-hp='p']"), $("[data-hp='b']")];
  const meter = $("[data-meter]");
  const [timeEl, callEl, status] = [$("[data-time]"), $("[data-call]"), $("[data-fight-status]")];
  const pausePanel = $("[data-pause-panel]");

  const backdrop = document.createElement("canvas");
  backdrop.width = W;
  backdrop.height = 180;

  /* ---------- the fight ---------- */
  let match: Match | null = null;
  let level: Level | null = null;
  let gear: ReadonlySet<GearId> = new Set();
  let frame = 0;
  let last = 0;
  let acc = 0;
  let phase: "intro" | "fight" | "paused" | "done" = "done";
  /** seconds of the level's call left, and the phase a pause returns to */
  let intro = 0;
  let resumeTo: "intro" | "fight" = "fight";
  let cheered = false;
  let callTimer = 0;

  const no = (l: Level) => levels.indexOf(l) + 1;
  const call = (text: string, ms = 900) => {
    callEl.textContent = text;
    callEl.hidden = false;
    callEl.classList.remove("is-on");
    void callEl.offsetWidth; // play its pop again
    callEl.classList.add("is-on");
    clearTimeout(callTimer);
    callTimer = window.setTimeout(() => (callEl.hidden = true), ms);
  };
  const say = (text: string) => (status.textContent = text);

  const hud = (m: Match) => {
    [m.p, m.b].forEach((f, i) => bars[i].style.setProperty("transform", `scaleX(${(f.hp / f.max).toFixed(3)})`));
    meter.style.setProperty("transform", `scaleX(${(m.p.meter / 100).toFixed(3)})`);
    meter.parentElement?.classList.toggle("is-full", m.p.meter >= 100);
    const secs = String(Math.ceil(m.time));
    if (timeEl.textContent !== secs) timeEl.textContent = secs;
  };
  /** paper from above, for a win */
  const cheer = (m: Match) => {
    cheered = true;
    const colors = ["#ffc47a", "#ff8a5c", "#a8f0dc", "#fff4e6", "#ff7fb0", "#c3b4ff"];
    for (let i = 0; i < 56; i++) m.bits.push({ x: 24 + Math.random() * 272, y: 14 - Math.random() * 60, vx: Math.random() * 30 - 15, vy: 0, t: 0, life: 1 + Math.random() * 0.5, color: colors[i % 6], s: 2 + (i % 2) });
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (!match || !level || phase === "paused") return;
    if (phase === "intro" && (intro -= dt) <= 0) begin();
    if (phase === "fight") {
      // the last blow, slowly
      acc += dt * (match.over && match.clock < match.over + 0.35 && !still ? 0.35 : 1);
      while (acc >= STEP && phase === "fight") {
        match.step(STEP);
        acc -= STEP;
      }
      if (match.p.st === "win" && !cheered && !still) cheer(match);
    }
    draw(ctx, backdrop, match, level, gear);
    hud(match);
  };
  const stop = () => {
    phase = "done";
    cancelAnimationFrame(frame);
  };

  const start = (id: string) => {
    const next = levels.find((l) => l.id === id);
    const before = next && levels[levels.indexOf(next) - 1];
    if (!next || (before && !beaten().has(before.id) && !beaten().has(next.id))) return; // locked
    level = next;
    gear = new Set(levels.filter((l) => beaten().has(l.id)).map((l) => l.reward.id));
    match = createMatch({ level: next.id, name: next.name, gear, still, hooks: { call, say, end } });
    cheered = false;
    const bctx = backdrop.getContext("2d");
    if (bctx) drawBackdrop(bctx, next.id, next.color);
    $("[data-boss-name]").textContent = next.name;
    for (const el of arena.querySelectorAll<HTMLElement>("[data-has]")) el.hidden = !gear.has(el.dataset.has as GearId);
    const tip = `${next.moves.join(". ")}.`;
    $("[data-tip-name]").textContent = `${next.name}:`;
    $("[data-tip]").textContent = tip;
    result.hidden = true;
    if (list) list.hidden = true;
    arena.hidden = false;
    pausePanel.hidden = true;
    $("[data-fight-pause]").setAttribute("aria-pressed", "false");
    bring(arena);
    arena.focus({ preventScroll: true });
    phase = "intro";
    acc = last = 0;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
    intro = 1;
    // the pictures of the panel after it come while he fights
    for (const img of result.querySelectorAll<HTMLImageElement>(`[data-r-boss="${next.id}"] img, [data-r-prize="${next.id}"] img`)) img.loading = "eager";
    say(`Level ${no(next)}: ${next.name}, ${next.what.toLowerCase()}. ${tip}`);
    call(`Level ${no(next)}`, 900);
  };
  /** after the call (counted in the loop, so a pause holds it) */
  const begin = () => {
    phase = "fight";
    call("Tanding!", 800);
    say("Fight!");
  };

  const pause = (on: boolean) => {
    if (on ? phase !== "fight" && phase !== "intro" : phase !== "paused") return;
    if (on) resumeTo = phase === "intro" ? "intro" : "fight";
    phase = on ? "paused" : resumeTo;
    pausePanel.hidden = !on;
    match?.held.clear();
    $("[data-fight-pause]").setAttribute("aria-pressed", String(on));
    if (on) $("[data-resume]").focus({ preventScroll: true });
    else arena.focus({ preventScroll: true });
    say(on ? "Paused." : "Back to the fight.");
  };

  /* ---------- after it ---------- */
  function end(won: boolean) {
    stop();
    if (!level) return;
    if (won) beat(level.id);
    show(won);
  }
  /** a win: what it gives, and the next level; a loss: how it can be done, and Retry */
  const show = (won: boolean) => {
    if (!level) return;
    const l = level;
    const next = levels[levels.indexOf(l) + 1];
    const champion = won && !next;
    arena.hidden = true;
    result.hidden = false;
    result.dataset.how = won ? "won" : "lost";
    const text = (sel: string, words: string) => ($(sel, result).textContent = words);
    text("[data-r-tag]", `Level ${no(l)} of ${levels.length}`); // a win also shows the K.O. chip before it
    text("[data-r-title]", champion ? "Juara!" : won ? `${l.name} is down!` : `${l.name} wins this one.`);
    text("[data-r-line]", champion ? `${l.won} All five are beaten: you are the champion of the kampung.` : won ? l.won : l.lost);
    for (const el of result.querySelectorAll<HTMLElement>("[data-r-prize]")) el.hidden = !won || el.dataset.rPrize !== l.id;
    for (const el of result.querySelectorAll<HTMLElement>("[data-r-boss]")) {
      el.hidden = el.dataset.rBoss !== l.id;
      el.classList.toggle("is-ko", won);
    }
    const [go, again] = [$<HTMLButtonElement>("[data-r-next]", result), $<HTMLButtonElement>("[data-r-again]", result)];
    go.hidden = !won || !next;
    if (next) {
      go.dataset.fight = next.id;
      go.textContent = `Level ${no(next)}: ${next.name}`;
    }
    again.dataset.fight = l.id;
    again.textContent = won ? "Fight again" : "Retry";
    again.classList.toggle("btn-primary", !won);
    const shareBtn = $<HTMLButtonElement>("[data-r-share]", result);
    shareBtn.hidden = $("[data-r-over]", result).hidden = !champion;
    say(won ? `K.O.! ${l.name} is down. You win: ${l.reward.name}, ${l.reward.what.toLowerCase()}. ${champion ? "All five are beaten." : `${l.reward.does} Next is level ${no(next)}: ${next.name}.`}` : `Emir is down. ${l.name} wins this one. ${l.lost}`);
    focusOn(champion ? shareBtn : won ? go : again, result);
  };

  const back = () => {
    stop();
    match = null;
    // the card to come back to: the next level, if it has just been opened
    const at = level && result.dataset.how === "won" && !result.hidden ? (levels[levels.indexOf(level) + 1] ?? level) : (level ?? levels[0]);
    if (leave) return leave(at.id);
    reset();
    showOpened();
    const card = root.querySelector<HTMLElement>(`[data-boss="${at.id}"]`);
    focusOn(card?.querySelector<HTMLElement>("[data-fight]"), card);
  };

  /* ---------- input ---------- */
  const onKey = (e: KeyboardEvent) => {
    if (!match || arena.hidden) return;
    if (e.key === "Escape" || e.code === "KeyP") {
      if (e.type === "keydown" && !e.repeat) pause(phase !== "paused");
      e.preventDefault();
      return;
    }
    const act = KEYS[e.code];
    if (!act || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("[data-pause-panel], .fight-bar")) return;
    e.preventDefault();
    if (e.type === "keydown") {
      if (!e.repeat && phase === "fight") match.press(act);
      match.held.add(act);
    } else match.held.delete(act);
  };
  /** R: again, once it is over */
  const onAgain = (e: KeyboardEvent) => {
    if (e.code !== "KeyR" || e.metaKey || e.ctrlKey || e.altKey || !level) return;
    e.preventDefault();
    start(level.id);
  };
  const pads = [...arena.querySelectorAll<HTMLElement>("[data-act]")];
  const onPadDown = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    const act = el.dataset.act ?? "";
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    el.classList.add("is-down");
    if (phase === "fight") match?.press(act);
    match?.held.add(act);
  };
  const onPadUp = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    el.classList.remove("is-down");
    match?.held.delete(el.dataset.act ?? "");
  };
  const onClick = (e: Event) => {
    const t = (e.target as Element).closest<HTMLElement>("button");
    if (!t) return;
    if (t.matches("[data-fight]")) start(t.dataset.fight ?? "");
    else if (t.matches("[data-fight-pause]")) pause(phase !== "paused");
    else if (t.matches("[data-resume]")) pause(false);
    else if (t.matches("[data-restart]")) start(level?.id ?? "");
    else if (t.matches("[data-r-share]")) share(t as HTMLButtonElement, "I beat all five in Tanding: the mosquito, the traffic jam, the flood, the power cut and Monday. Your turn?", `${location.origin}/#tanding`, say);
    else if (t.matches("[data-r-over]")) {
      startOver();
      level = levels[0];
      result.dataset.how = "";
      back();
    } else if (t.matches("[data-quit], [data-r-back]")) back();
  };
  const noMenu = (e: Event) => e.preventDefault();
  const onBlur = () => {
    match?.held.clear();
    if (!match?.over) pause(true);
  };
  const onHidden = () => document.hidden && onBlur();

  const ac = new AbortController();
  const on = { signal: ac.signal };
  arena.addEventListener("keydown", onKey, on);
  arena.addEventListener("keyup", onKey, on);
  result.addEventListener("keydown", onAgain, on);
  pads.forEach((el) => {
    el.addEventListener("pointerdown", onPadDown, on);
    el.addEventListener("pointerup", onPadUp, on);
    el.addEventListener("pointercancel", onPadUp, on);
    el.addEventListener("contextmenu", noMenu, on);
  });
  root.addEventListener("click", onClick, on);
  window.addEventListener("blur", onBlur, on);
  document.addEventListener("visibilitychange", onHidden, on);
  if (first) start(first);

  return () => {
    ac.abort();
    clearTimeout(callTimer);
    stop();
    reset();
  };
}
