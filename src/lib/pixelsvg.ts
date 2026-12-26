/**
 * Tanding's pixel art (src/scripts/fightArt.ts) as SVG, at build time: a stand-in
 * for a canvas that writes every fillRect as a rect. For the social card, and for
 * the pictures of the bosses on the ride's stage and on their cards (saved as
 * bitmaps with the scenery, src/lib/scene.ts). Only what the sprites use;
 * clipping is left out (these poses do not need it).
 */
import { drawBoss, drawEmir } from "../scripts/fightArt";
import type { BossId } from "./bosses";

function recorder() {
  const rects: string[] = [];
  /** the drawing's own bounds: left, top, right, bottom */
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const ctx = {
    fillStyle: "#000" as string,
    globalAlpha: 1,
    fillRect(x: number, y: number, w: number, h: number) {
      const rgba = /^rgba\(([^)]+)\)$/.exec(this.fillStyle);
      const [fill, alpha] = rgba ? [`rgb(${rgba[1].split(",").slice(0, 3).join(",")})`, Number(rgba[1].split(",")[3])] : [this.fillStyle, 1];
      const op = alpha * this.globalAlpha;
      rects.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${op < 1 ? ` fill-opacity="${op}"` : ""}/>`);
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + w), Math.max(box[3], y + h)];
    },
    save() {},
    restore() {},
    beginPath() {},
    rect() {},
    clip() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects, box };
}

const svgOf = (rects: string[], [x, y, w, h]: number[], scale = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="${x} ${y} ${w} ${h}" shape-rendering="crispEdges">${rects.join("")}</svg>`;

/** Emir squaring up to Legacy PHP. */
export function fightPoster() {
  const W = 120;
  const H = 74;
  const floor = 70;
  const { ctx, rects } = recorder();
  ctx.fillStyle = "rgba(10,4,16,0.35)";
  ctx.fillRect(18, floor - 1, 16, 3);
  ctx.fillRect(68, floor - 1, 40, 3);
  drawEmir(ctx, { x: 26, y: floor, f: 1, pose: "punch", t: 0, time: 0 });
  drawBoss(ctx, "php", { x: 88, y: floor, f: -1, pose: "windup", t: 0, time: 0 });
  return { svg: svgOf(rects, [0, 0, W, H]) };
}

export interface Sprite {
  svg: string;
  /** its size, in the game's pixels, and how far it goes below its feet */
  w: number;
  h: number;
  foot: number;
}

/** A boss alone, facing left, cut to its own pixels: each saved 8 times larger, so it is
 * clean at any size it is shown in. */
function sprite(id: BossId, pose: "idle" | "ko"): Sprite {
  const { ctx, rects, box } = recorder();
  drawBoss(ctx, id, { x: 0, y: 0, f: -1, pose, t: 0, time: 0.1 });
  const [x, y, right, bottom] = box;
  return { svg: svgOf(rects, [x, y, right - x, bottom - y], 4), w: right - x, h: bottom - y, foot: bottom };
}

const ids: BossId[] = ["megapixel", "surge", "jank", "php"];
/** Each boss standing (up) and beaten (down). */
export const bossSprites = Object.fromEntries(ids.map((id) => [id, { up: sprite(id, "idle"), down: sprite(id, "ko") }])) as Record<BossId, { up: Sprite; down: Sprite }>;
