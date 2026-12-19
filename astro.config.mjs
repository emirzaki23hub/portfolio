// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://www.emirzaki.my.id",
  trailingSlash: "always",
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  image: {
    domains: ["cdn.strapi-emir.my.id", "cms.strapi-emir.my.id"],
  },
  // every build is a content or code change, so the build date is the pages' lastmod
  integrations: [sitemap({ lastmod: new Date() })],
  vite: { plugins: [tailwindcss()] },
});
