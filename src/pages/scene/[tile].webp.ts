import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { tiles } from "@/lib/scene";

/** The scenery tiles as bitmaps; src/lib/scene.ts says why. Lossless is the smallest for
 * flat colours; the blurred clouds are lossy. */
export const getStaticPaths: GetStaticPaths = () =>
  tiles.map(({ file, svg, lossy, scale, bleed }) => ({ params: { tile: file }, props: { svg, lossy, scale, bleed } }));

export const GET: APIRoute = async ({ props }) => {
  const { svg, scale, bleed } = props;
  const drawn = sharp(Buffer.from(svg), { density: 72 * scale });
  const { width, height } = await drawn.metadata();
  const webp = await (bleed ? drawn.extract({ left: bleed, top: 0, width: width - 2 * bleed, height }) : drawn)
    .webp(props.lossy ? { quality: 78, alphaQuality: 70, effort: 6 } : { lossless: true, effort: 6 })
    .toBuffer();
  return new Response(new Uint8Array(webp), { headers: { "Content-Type": "image/webp" } });
};
