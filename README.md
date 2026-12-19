# emirzaki.my.id

Portfolio of Muhammad Emirzaki. Astro (static output), Tailwind v4, Strapi as a build-time CMS.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server at http://localhost:4321 |
| `npm run build` | Type-check (`astro check`) then build to `dist/` |
| `npm run preview` | Serve the built `dist/` |

## Content

Content is fetched from Strapi **at build time** (`src/lib/strapi.ts`). If Strapi is unreachable, the build
uses the local data in `src/data/index.ts`, so a CMS outage never breaks a deploy. Copy `.env.example` to `.env`
and set `STRAPI_URL` and a read-only `STRAPI_API_TOKEN`.

Project images: remote Strapi/MinIO URLs are optimized at build; local fallbacks live in `src/assets/projects/`.

## Structure

```
src/
├─ layouts/Layout.astro       SEO, JSON-LD, ClientRouter, curtain, skip link
├─ pages/                     index, work/, work/[slug], 404, robots.txt
├─ components/                static .astro components (home/ = home sections)
├─ scripts/app.ts             all client JS: door transition, reveal, clock, copy, menu, filter
├─ lib/                       strapi client, site constants, image resolver
└─ styles/global.css          tokens (@theme), fonts, bento, motion
public/fonts/                 self-hosted Archivo + JetBrains Mono (OFL)
```

## Deploy

`dist/` is plain static files. For Nginx, serve it with `try_files $uri $uri/ =404;` and `error_page 404 /404.html;`.
URLs use trailing slashes (`/work/adgi/`).
