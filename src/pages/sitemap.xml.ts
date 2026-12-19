import type { APIRoute } from "astro";

/**
 * The sitemap's address has always been /sitemap.xml (robots.txt, Search
 * Console), so it stays there: an index of the page list that @astrojs/sitemap
 * writes to sitemap-0.xml at build time.
 */
export const GET: APIRoute = ({ site }) =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>${new URL("sitemap-0.xml", site)}</loc></sitemap>
</sitemapindex>
`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
