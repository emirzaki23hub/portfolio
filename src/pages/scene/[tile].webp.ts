import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { TILE_SCALE, tiles } from "@/lib/scene";

/** The scenery tiles as bitmaps; src/lib/scene.ts says why. Lossless is the smallest here: flat colours. */
export const getStaticPaths: GetStaticPaths = () =>
  tiles.map(({ file, svg }) => ({ params: { tile: file }, props: { svg } }));

export const GET: APIRoute = async ({ props }) => {
  const webp = await sharp(Buffer.from(props.svg), { density: 72 * TILE_SCALE })
    .webp({ lossless: true, effort: 6 })
    .toBuffer();
  return new Response(new Uint8Array(webp), { headers: { "Content-Type": "image/webp" } });
};
