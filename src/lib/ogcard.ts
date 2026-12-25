/**
 * Social cards (1200 × 630) for links shared on WhatsApp, LinkedIn and the
 * like: the ride's dusk, the page's title in the site's fonts, and its picture
 * (a client project's pixel building from the city map, a side project's
 * screenshot, the whole map, or a sheet of the CV). Made at build time by
 * src/pages/og/[card].png.ts, so a new project gets its card at the next build.
 */
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { measure, textPath, wrap, type TextStyle } from "./textpath";

export const OG_W = 1200;
export const OG_H = 630;
const PAPER = "#fff4e6";
const INK = "#2a1730";
const ROAD = 560;

export type Art =
  | { kind: "pixel"; svg: string; max: [number, number]; at: [number, number] }
  | { kind: "shot"; file: string }
  | { kind: "sheet"; name: string; lines: string[] };

export interface Card {
  /** the tag at the top: the stop, then what it is */
  tag: [string, string];
  title: string;
  /** on the paper card under the title */
  lines: string[];
  /** a short description, wrapped to two lines at most */
  blurb?: string;
  /** a small mono line under that (a stack) */
  note?: string;
  art: Art;
  accent?: string;
}

function prng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** the ride's dusk: sky, sun, clouds, the skyline and the road */
function backdrop() {
  const r = prng(11);
  let city = "";
  for (let x = -10; x < OG_W; ) {
    const w = 30 + r() * 70;
    const h = 60 + r() * 150;
    city += `<rect x="${x.toFixed(0)}" y="${(ROAD - 12 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 12).toFixed(0)}" fill="#b0577a" opacity="0.8"/>`;
    x += w + r() * 22;
  }
  let mid = "";
  for (let x = -20; x < OG_W; ) {
    const w = 60 + r() * 90;
    const h = 40 + r() * 90;
    const y = ROAD - h;
    mid += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${["#3d1f3f", "#432243", "#381c3a"][Math.floor(r() * 3)]}"/>`;
    mid += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="2" fill="#e9876a" opacity="0.5"/>`;
    for (let c = 8; c < w - 10; c += 14)
      for (let k = 10; k < h - 10; k += 18) if (r() > 0.72) mid += `<rect x="${(x + c).toFixed(0)}" y="${(y + k).toFixed(0)}" width="6" height="8" fill="#ffc777" opacity="${(0.35 + r() * 0.5).toFixed(2)}"/>`;
    x += w + r() * 12;
  }
  let clouds = "";
  for (let i = 0; i < 9; i++) {
    const y = 120 + r() * 300;
    const w = 140 + r() * 360;
    const low = y / 420;
    clouds += `<rect x="${(r() * OG_W - 100).toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${(8 + r() * 10).toFixed(0)}" rx="8" fill="${low > 0.6 ? "#ffb48a" : low > 0.4 ? "#e98a94" : "#a8618f"}" opacity="${(0.3 + low * 0.35).toFixed(2)}"/>`;
  }
  let lane = "";
  for (let x = 20; x < OG_W; x += 150) lane += `<rect x="${x}" y="598" width="62" height="4" fill="#ffe4c4" opacity="0.55"/>`;
  return `
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#251c4a"/><stop offset="0.3" stop-color="#3c275c"/><stop offset="0.55" stop-color="#6a3566"/>
        <stop offset="0.72" stop-color="#a44a63"/><stop offset="0.82" stop-color="#d86a5a"/><stop offset="0.9" stop-color="#f59a62"/>
      </linearGradient>
      <radialGradient id="sun" cx="0.5" cy="0.45" r="0.5"><stop offset="0" stop-color="#fff6dc"/><stop offset="0.55" stop-color="#ffe0a0"/><stop offset="1" stop-color="#ffc47a"/></radialGradient>
      <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffc47a" stop-opacity="0.5"/><stop offset="1" stop-color="#ff8c5a" stop-opacity="0"/></radialGradient>
      <filter id="soft" x="-10%" y="-200%" width="120%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>
      <filter id="blur"><feGaussianBlur stdDeviation="9"/></filter>
      <filter id="tshadow" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="drop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#1c0a22" flood-opacity="0.55"/></filter>
    </defs>
    <rect width="${OG_W}" height="${OG_H}" fill="url(#sky)"/>
    <circle cx="1000" cy="${ROAD - 40}" r="300" fill="url(#glow)"/>
    <circle cx="1000" cy="${ROAD - 40}" r="96" fill="url(#sun)"/>
    <g filter="url(#soft)">${clouds}</g>
    ${city}${mid}
    <rect y="${ROAD}" width="${OG_W}" height="${OG_H - ROAD}" fill="#2a1e31"/>
    <rect y="${ROAD}" width="${OG_W}" height="3" fill="#b66a6c"/>
    <rect y="${ROAD + 3}" width="${OG_W}" height="8" fill="#6b3f5c"/>
    ${lane}`;
}

/** pixel art scaled up by whole pixels (nearest neighbour), trimmed to what is drawn */
async function pixels(svg: string, [maxW, maxH]: [number, number]) {
  const { data, info } = await sharp(Buffer.from(svg)).png().trim({ threshold: 0 }).toBuffer({ resolveWithObject: true });
  const k = Math.max(1, Math.floor(Math.min(maxW / info.width, maxH / info.height)));
  const w = info.width * k;
  const h = info.height * k;
  const png = await sharp(data).resize(w, h, { kernel: "nearest" }).png().toBuffer();
  return { href: `data:image/png;base64,${png.toString("base64")}`, w, h };
}

async function art(a: Art) {
  if (a.kind === "pixel") {
    const p = await pixels(a.svg, a.max);
    const [cx, bottom] = a.at;
    const x = cx - p.w / 2;
    const y = bottom - p.h;
    return `<ellipse cx="${cx}" cy="${bottom - 6}" rx="${(p.w * 0.42).toFixed(0)}" ry="16" fill="#140a1c" opacity="0.45" filter="url(#blur)"/>
      <image x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${p.w}" height="${p.h}" href="${p.href}"/>`;
  }
  if (a.kind === "shot") {
    const [W, H] = [468, 300];
    const img = await sharp(await readFile(a.file)).resize(W, H, { fit: "cover", position: "top" }).png().toBuffer();
    return `<g transform="rotate(3 ${930} ${300})" filter="url(#drop)">
      <rect x="${930 - W / 2 - 12}" y="${300 - H / 2 - 12}" width="${W + 24}" height="${H + 24}" rx="16" fill="${PAPER}"/>
      <clipPath id="shot"><rect x="${930 - W / 2}" y="${300 - H / 2}" width="${W}" height="${H}" rx="8"/></clipPath>
      <image x="${930 - W / 2}" y="${300 - H / 2}" width="${W}" height="${H}" href="data:image/png;base64,${img.toString("base64")}" clip-path="url(#shot)"/>
    </g>`;
  }
  // a sheet of the CV, tilted on the table
  const [x, y, W, H] = [790, 92, 330, 440];
  let lines = "";
  let ly = y + 108;
  for (const [i, label] of a.lines.entries()) {
    lines += textPath(label.toUpperCase(), x + 30, ly, { face: "sansBold", size: 13, fill: "#1f4e79", tracking: 0.6 });
    lines += `<rect x="${x + 30}" y="${ly + 6}" width="${W - 60}" height="1.5" fill="#1f4e79"/>`;
    for (let k = 0; k < (i ? 3 : 2); k++) lines += `<rect x="${x + 30}" y="${ly + 18 + k * 13}" width="${(W - 60) * (0.62 + ((i * 7 + k * 5) % 10) / 28)}" height="6" rx="3" fill="#cbc3cf"/>`;
    ly += i ? 84 : 70;
  }
  return `<g transform="rotate(-4 ${x + W / 2} ${y + H / 2})" filter="url(#drop)">
    <rect x="${x}" y="${y}" width="${W}" height="${H}" rx="6" fill="#fffdf9"/>
    ${textPath(a.name, x + 30, y + 56, { face: "sansBold", size: 25, fill: "#1f4e79" })}
    <rect x="${x + 30}" y="${y + 70}" width="200" height="7" rx="3.5" fill="#3a3340"/>
    ${lines}
  </g>`;
}

/** the left column: tag, title, the paper card and the byline */
function words(c: Card) {
  const X = 64;
  const accent = c.accent ?? "#ffb45e";
  const tagStyle: TextStyle = { face: "mono", size: 21, tracking: 1.3 };
  const [km, what] = [c.tag[0].toUpperCase(), c.tag[1].toUpperCase()];
  const kmW = measure(km, tagStyle) + 28;
  const tagW = kmW + 16 + measure(what, tagStyle) + 22;
  let out = `<rect x="${X}" y="52" width="${tagW.toFixed(0)}" height="46" rx="23" fill="${PAPER}" opacity="0.94"/>
    <rect x="${X + 5}" y="57" width="${kmW.toFixed(0)}" height="36" rx="18" fill="${accent}"/>
    ${textPath(km, X + 19, 82, { ...tagStyle, fill: INK })}
    ${textPath(what, X + 5 + kmW + 14, 82, { ...tagStyle, fill: INK })}`;

  // the title: as big as fits in two lines
  let size = 92;
  let lines = wrap(c.title, { face: "display", size }, 640);
  while ((lines.length > 2 || lines.some((l) => measure(l, { face: "display", size }) > 660)) && size > 52) {
    size -= 4;
    lines = wrap(c.title, { face: "display", size }, 640);
  }
  let y = 112 + size * 0.95;
  for (const line of lines) {
    out += `<g opacity="0.45" filter="url(#tshadow)">${textPath(line, X, y + 4, { face: "display", size, fill: "#1e0c28" })}</g>`;
    out += textPath(line, X, y, { face: "display", size, fill: PAPER });
    y += size * 1.02;
  }

  // the paper card: bold first line, then the rest, a blurb in two lines at most, the stack
  const rows: { text: string; style: TextStyle; fill: string }[] = c.lines.map((text, i) => ({
    text,
    style: i ? { face: "sans", size: 25 } : { face: "sansBold", size: 29 },
    fill: i ? "#5a3f5f" : INK,
  }));
  if (c.blurb) {
    const st: TextStyle = { face: "sans", size: 26 };
    let lines = wrap(c.blurb, st, 600);
    if (lines.length > 2) lines = [lines[0], lines[1].replace(/\s*\S*$/, "") + "…"];
    rows.push(...lines.map((text) => ({ text, style: st, fill: rows.length ? "#5a3f5f" : INK })));
  }
  if (rows.length) {
    const w = Math.max(...rows.map((r) => measure(r.text, r.style))) + 52;
    const h = 30 + rows.length * 38 + (c.note ? 34 : 0);
    const top = y - size * 0.55 + 26;
    out += `<rect x="${X}" y="${top.toFixed(0)}" width="${Math.min(w, 660).toFixed(0)}" height="${h}" rx="16" fill="${PAPER}" filter="url(#drop)"/>`;
    rows.forEach((r, i) => (out += textPath(r.text, X + 26, top + 48 + i * 38, { ...r.style, fill: r.fill })));
    if (c.note) out += textPath(c.note, X + 26, top + 48 + rows.length * 38 + 2, { face: "mono", size: 18, fill: "#7a5a7f", tracking: 0.4 });
  }
  out += textPath("MUHAMMAD EMIRZAKI · EMIRZAKI.MY.ID", X, 609, { face: "mono", size: 17, fill: PAPER, tracking: 1.5, extra: ` opacity="0.85"` });
  return out;
}

export async function renderCard(c: Card): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${OG_W}" height="${OG_H}" viewBox="0 0 ${OG_W} ${OG_H}">
    ${backdrop()}${await art(c.art)}${words(c)}</svg>`;
  return sharp(Buffer.from(svg)).png({ palette: true, colours: 256, dither: 0.6, effort: 8 }).toBuffer();
}
