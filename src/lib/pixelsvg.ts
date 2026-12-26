/**
 * Tanding's pixel art (src/scripts/fightArt.ts) as SVG, at build time: a stand-in
 * for a canvas that writes every fillRect as a rect. For the social card, and for
 * the pictures of the five and of what they give, on the ride's stage and on the
 * cards (saved as bitmaps with the scenery, src/lib/scene.ts).
 */
import { drawEmir, drawFoe, drawGear } from "../scripts/fightArt";
import { levels, type GearId, type LevelId } from "./levels";

/** @param shade everything in this one colour, but for the eyes: who waits in the dark */
function recorder(shade?: string) {
  const rects: string[] = [];
  /** the drawing's own bounds: left, top, right, bottom */
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const EYES = ["#fff", "#ff5a4a"];
  const ctx = {
    fillStyle: "#000" as string,
    globalAlpha: 1,
    fillRect(x: number, y: number, w: number, h: number) {
      const rgba = /^rgba\(([^)]+)\)$/.exec(this.fillStyle);
      const [fill, alpha] = rgba ? [`rgb(${rgba[1].split(",").slice(0, 3).join(",")})`, Number(rgba[1].split(",")[3])] : [this.fillStyle, 1];
      const op = Math.round(alpha * this.globalAlpha * 100) / 100;
      if (shade && op < 0.6) return; // light is not to be seen there
      rects.push(shade ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${EYES.includes(fill) ? "#ffdf9a" : shade}"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${op < 1 ? ` fill-opacity="${op}"` : ""}/>`);
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + w), Math.max(box[3], y + h)];
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects, box };
}

const svgOf = (rects: string[], [x, y, w, h]: number[], scale = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="${x} ${y} ${w} ${h}" shape-rendering="crispEdges">${rects.join("")}</svg>`;

/** Emir, with all he has won, squaring up to Monday. */
export function fightPoster() {
  const [W, H, floor] = [120, 78, 74];
  const { ctx, rects } = recorder();
  ctx.fillStyle = "rgba(10,4,16,0.35)";
  ctx.fillRect(12, floor - 1, 18, 3);
  ctx.fillRect(66, floor - 1, 40, 3);
  drawEmir(ctx, { x: 20, y: floor, f: 1, pose: "punch", t: 0, time: 0 }, new Set<GearId>(["raket", "bot", "senter"]));
  drawFoe(ctx, "senin", { x: 86, y: floor, f: -1, pose: "windup", t: 0, time: 0 });
  return { svg: svgOf(rects, [0, 0, W, H]) };
}

export interface Sprite {
  svg: string;
  /** its size, in the game's pixels, and how far it goes below its feet (less than 0: it hangs in the air) */
  w: number;
  h: number;
  foot: number;
}

const HANGS = 15; // px: Nyamuk never stands

/** One of them alone, facing left, cut to its own pixels: each saved 4 times larger, and
 * twice that as a bitmap, so it is clean at any size it is shown in. */
function sprite(id: LevelId, pose: "idle" | "ko", shade?: string): Sprite {
  const { ctx, rects, box } = recorder(shade);
  drawFoe(ctx, id, { x: 0, y: 0, f: -1, pose, t: 0, time: 0.1 });
  const [x, y, right, bottom] = box;
  return { svg: svgOf(rects, [x, y, right - x, bottom - y], 4), w: right - x, h: bottom - y, foot: bottom - (id === "nyamuk" && pose === "idle" ? HANGS : 0) };
}

const SHADE = "#150d24";
/** Each of the five: standing, beaten, and as a shadow while its level is locked. */
export const sprites = Object.fromEntries(levels.map(({ id }) => [id, { up: sprite(id, "idle"), down: sprite(id, "ko"), shade: sprite(id, "idle", SHADE) }])) as Record<LevelId, { up: Sprite; down: Sprite; shade: Sprite }>;

/** What each of them gives, on its 20 × 20 pixels. */
export const gearSvgs = Object.fromEntries(
  levels.map(({ reward: { id } }) => {
    const { ctx, rects } = recorder();
    drawGear(ctx, id, 0, 0);
    return [id, svgOf(rects, [0, 0, 20, 20], 4)];
  }),
) as Record<GearId, string>;
