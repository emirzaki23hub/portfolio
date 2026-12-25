/**
 * Text as SVG paths, in the site's own fonts, for images made at build time
 * (the social cards). A build server has no fonts installed, so SVG <text>
 * would fall back to whatever it finds; paths look the same everywhere.
 */
import * as fontkit from "fontkit";
import { join } from "node:path";
import { readFileSync } from "node:fs";

type Face = "display" | "sans" | "sansBold" | "mono";

const open = (file: string) => fontkit.create(readFileSync(join(process.cwd(), "public/fonts", file))) as fontkit.Font;
let faces: Record<Face, fontkit.Font> | undefined;
const face = (f: Face) => {
  faces ??= {
    display: open("fraunces-var.woff2").getVariation({ wght: 600 }),
    sans: open("instrument-sans-var.woff2").getVariation({ wght: 500 }),
    sansBold: open("instrument-sans-var.woff2").getVariation({ wght: 650 }),
    mono: open("dm-mono-500.woff2"),
  };
  return faces[f];
};

export interface TextStyle {
  face: Face;
  size: number;
  /** extra space after each letter, in px */
  tracking?: number;
}

/** how wide the text is, in px */
export function measure(text: string, s: TextStyle) {
  const font = face(s.face);
  const run = font.layout(text);
  return (run.advanceWidth * s.size) / font.unitsPerEm + (s.tracking ?? 0) * Math.max(0, run.glyphs.length - 1);
}

/** the text as one <g> of paths, its baseline at y; anchor "end" sets x as the right edge */
export function textPath(text: string, x: number, y: number, s: TextStyle & { fill: string; anchor?: "start" | "end"; extra?: string }) {
  const font = face(s.face);
  const k = s.size / font.unitsPerEm;
  const run = font.layout(text);
  const track = (s.tracking ?? 0) / k;
  let pen = 0;
  let d = "";
  run.glyphs.forEach((g, i) => {
    const p = run.positions[i];
    const path = g.path.toSVG();
    if (path) d += `<path transform="translate(${(pen + p.xOffset).toFixed(1)} ${p.yOffset.toFixed(1)})" d="${path}"/>`;
    pen += p.xAdvance + track;
  });
  const left = s.anchor === "end" ? x - measure(text, s) : x;
  return `<g fill="${s.fill}"${s.extra ?? ""} transform="translate(${left.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})">${d}</g>`;
}

/** break text into lines no wider than max */
export function wrap(text: string, s: TextStyle, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next, s) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
