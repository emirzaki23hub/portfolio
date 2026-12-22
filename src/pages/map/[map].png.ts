import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { cityFile } from "@/lib/citymap";
import { getPortfolioData } from "@/lib/strapi";

/** The client-work city map as pixel art: 1 pixel a unit, scaled up in CSS with
 * image-rendering: pixelated (src/lib/citymap.ts). A palette PNG is the smallest
 * for its few flat colours. */
export const getStaticPaths: GetStaticPaths = async () => {
  const data = await getPortfolioData();
  const ids = data.projects.filter((p) => p.kind === "client").map((p) => p.id);
  if (!ids.length) return [];
  const { file, svg } = cityFile(ids);
  return [{ params: { map: file.replace(/\.png$/, "") }, props: { svg } }];
};

export const GET: APIRoute = async ({ props }) => {
  const png = await sharp(Buffer.from(props.svg)).png({ palette: true, effort: 10 }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
