import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { TILE_SCALE, tiles } from "@/lib/scene";

/** The scenery tiles as bitmaps; src/lib/scene.ts says why. Lossless is the smallest for
 * flat colours; the blurred clouds are lossy. */
export const getStaticPaths: GetStaticPaths = () =>
  tiles.map(({ file, svg, lossy }) => ({ params: { tile: file }, props: { svg, lossy } }));

export const GET: APIRoute = async ({ props }) => {
  const webp = await sharp(Buffer.from(props.svg), { density: 72 * TILE_SCALE })
    .webp(props.lossy ? { quality: 78, alphaQuality: 70, effort: 6 } : { lossless: true, effort: 6 })
    .toBuffer();
  return new Response(new Uint8Array(webp), { headers: { "Content-Type": "image/webp" } });
};
