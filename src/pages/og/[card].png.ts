import type { APIRoute, GetStaticPaths } from "astro";
import { getPortfolioData } from "@/lib/strapi";
import { buildChapters, projectStops } from "@/lib/ride";
import { cityBlock, cityMap } from "@/lib/citymap";
import { buildCv } from "@/lib/cv";
import { renderCard, type Card } from "@/lib/ogcard";
import { resolveImage } from "@/lib/images";
import { fightPoster } from "@/lib/pixelsvg";
import type { Project } from "@/data";

/**
 * The social card of each case study, of /work/, /cv/, /brief/ and /tanding/ (the home page
 * keeps public/og-image.png): 1200 × 630, made at build time from the data.
 */
export const getStaticPaths = (async () => {
  const data = await getPortfolioData();
  return [...data.projects.map((p) => ({ params: { card: p.id } })), { params: { card: "work" } }, { params: { card: "cv" } }, { params: { card: "brief" } }, { params: { card: "tanding" } }];
}) satisfies GetStaticPaths;

/** the file of a project's screenshot, when it is one of the site's own images (not the CMS's) */
const shotFile = (p: Project) => {
  const img = resolveImage(p.image) as { fsPath?: string } | string | undefined;
  return typeof img === "object" ? img.fsPath : undefined;
};

export const GET: APIRoute = async ({ params }) => {
  const data = await getPortfolioData();
  const stops = projectStops(data);
  const clients = data.projects.filter((p) => p.kind === "client");
  let card: Card;

  if (params.card === "work") {
    const kms = [...new Set([...stops.values()].map((s) => s.km.replace("KM ", "")))];
    card = {
      tag: [`KM ${kms.join("–")}`, `${data.projects.length} projects`],
      title: "Work along the road",
      lines: ["Side projects and client work", `${clients.length} sites built at PT Multi Bit Group Asia`],
      art: { kind: "pixel", svg: cityMap(clients.map((p) => p.id)).svg, max: [740, 560], at: [860, 640] },
      accent: "#ff7ab3",
    };
  } else if (params.card === "cv") {
    const cv = buildCv(data);
    card = {
      tag: ["CV", "PDF and print"],
      title: cv.author,
      lines: [data.personalInfo.title, "React · Next.js · TypeScript · Node.js · Go"],
      note: "EMIRZAKI.MY.ID/CV",
      art: { kind: "sheet", name: cv.name, lines: ["Professional summary", "Work experience", "Selected projects", "Education"] },
    };
  } else if (params.card === "brief") {
    const cv = buildCv(data);
    card = {
      tag: ["1 min", "Quick read"],
      title: cv.author,
      lines: [`${data.personalInfo.title} · Jakarta`, `Currently at ${data.experiences[0].company}`],
      note: "EMIRZAKI.MY.ID/BRIEF",
      art: { kind: "sheet", name: cv.name, lines: ["Experience", "Selected side projects", "Stack", "Contact"] },
      accent: "#86dcc4",
    };
  } else if (params.card === "tanding") {
    card = {
      tag: [buildChapters(data).find((c) => c.kind === "panggung")?.kicker.split(" · ")[0] ?? "Tanding", "Boss fights"],
      title: "Tanding",
      lines: ["Boss fights from real projects", "Win the round, then read the story"],
      note: "EMIRZAKI.MY.ID/TANDING",
      art: { kind: "pixel", svg: fightPoster().svg, max: [560, 420], at: [890, 600] },
      accent: "#ff8a5c",
    };
  } else {
    const p = data.projects.find((x) => x.id === params.card)!;
    const client = p.kind === "client";
    const file = shotFile(p);
    card = {
      tag: [stops.get(p.id)?.km ?? "KM 00", client ? "Client work" : "Side project"],
      title: p.title,
      lines: [[p.role, p.year].filter(Boolean).join(" · "), client && p.builtAt ? `Built at ${p.builtAt}` : ""].filter(Boolean),
      blurb: client ? undefined : p.description,
      note: p.tech.length ? p.tech.slice(0, 4).join(" · ").toUpperCase() : undefined,
      art: client || !file ? { kind: "pixel", svg: cityBlock(p.id), max: [440, 470], at: [945, 590] } : { kind: "shot", file },
      accent: client ? "#ffb45e" : "#86dcc4",
    };
  }

  return new Response(new Uint8Array(await renderCard(card)), { headers: { "Content-Type": "image/png" } });
};
