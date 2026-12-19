import type { ImageMetadata } from "astro";

const local = import.meta.glob<{ default: ImageMetadata }>(
  "/src/assets/projects/*.{webp,png,jpg,jpeg,avif}",
  { eager: true }
);

/**
 * Remote URLs (Strapi/MinIO) pass through; a bare file name resolves to the
 * matching file in src/assets/projects so astro:assets can optimize it.
 */
export function resolveImage(src?: string): ImageMetadata | string | undefined {
  if (!src) return undefined;
  if (/^https?:\/\//.test(src)) return src;
  const name = src.split("/").pop();
  const hit = Object.entries(local).find(([path]) => path.endsWith(`/${name}`));
  return hit?.[1].default;
}
