import type { ImageMetadata } from "astro";
import { slugify, type PortfolioData } from "./strapi";
import { resolveImage } from "./images";
import { pad, whatsappHref, workOrder } from "./site";
import { MAP_H, MAP_W, cityFile } from "./citymap";
import { levels, type Level } from "./levels";

/**
 * The home page is one ride through Jakarta at dusk. Each chapter is one stop:
 * start, school and jobs in order (the experience), then the projects at two
 * stops of their own (client work at the office, and side projects), the
 * workshop, the stage (Tanding: a fighting game in five levels), the parking
 * (contact), and the lights where a last race starts (Kejar senja, a game).
 */

export type Sign =
  | { type: "none" }
  | { type: "green"; title: string; sub: string }
  /** the projects' screenshots: on an open-air cinema screen (layar tancap, client
   * work) or on the poster panels of a bus shelter (halte, side projects) */
  | { type: "screen" | "halte"; shots: { title: string; image?: ImageMetadata | string; href: string }[] }
  /** names of the tools shown on the engine and on the body (Workshop.astro) */
  | { type: "garage"; back: string[]; front: string[] }
  | { type: "panggung" }
  | { type: "parking" }
  /** traffic lights and the sign for the finish: where Kejar senja starts */
  | { type: "lights" };

export interface Chapter {
  id: string;
  kind: "intro" | "edu" | "job" | "projects" | "garage" | "panggung" | "park" | "senja";
  /** Timeline label (two lines) */
  tl: [string, string];
  kicker: string;
  heading: string;
  sub?: string;
  body?: string;
  list?: { title: string; items: string[] };
  chips?: string[];
  links?: { label: string; href: string; external?: boolean; primary?: boolean; download?: string }[];
  /** the projects stop: one card each */
  cards?: { id: string; no: string; title: string; category: string; image?: ImageMetadata | string; tech: string[]; href: string; role?: string; blurb?: string }[];
  /** client work: the pixel city map, with a pin (percent) for each card, in card order */
  map?: { src: string; w: number; h: number; pins: ({ x: number; y: number } | undefined)[] };
  /** Tanding: its levels, on the stage and as cards to pick from */
  levels?: Level[];
  sign: Sign;
}

function years(period: string): { label: string; short: string } {
  const ys = period.match(/\b(19|20)\d{2}\b/g) ?? [];
  const present = /present|now|sekarang/i.test(period);
  const a = ys[0];
  const b = present ? "now" : ys[ys.length - 1];
  if (!a) return { label: period, short: period };
  if (!b || a === b) return { label: a, short: a };
  return { label: `${a} — ${b}`, short: `${a}–${b === "now" ? "now" : b.slice(2)}` };
}

function shortName(name: string) {
  const paren = name.match(/\(([^)]+)\)/);
  if (paren) return paren[1];
  return name.replace(/^PT\s+/i, "").replace(/\s+(Group\s+)?Asia$/i, "").replace(/\.id$/i, "");
}

export function buildChapters(data: PortfolioData): Chapter[] {
  const p = data.personalInfo;
  const out: Chapter[] = [];
  let km = 0;
  const kicker = (label: string) => `KM ${pad(km++)} · ${label}`;
  /** Stop ids show in the address bar (/#iseller), so they are readable and unique. */
  const stopId = (name: string) => {
    const id = slugify(name) || "stop";
    return out.some((c) => c.id === id) ? `${id}-${out.length}` : id;
  };

  /** Those of the names that are among the tools ("PHP" also when listed as "PHP (Laravel)"). */
  const known = (names: string[]) => names.filter((name) => data.skills.some((s) => s.name === name || s.name.startsWith(`${name} `)));

  out.push({
    id: "start",
    kind: "intro",
    tl: ["Hi", "Start"],
    kicker: kicker(`${p.location}`),
    heading: p.name,
    sub: `${p.title}. Fast up front, solid under the hood.`,
    body: "Hop on: an evening ride across Jakarta, where every stop is a chapter of my work. Stop to read, and the city lights up.",
    sign: { type: "none" },
  });

  for (const ed of data.education) {
    const y = years(ed.period);
    out.push({
      id: stopId(shortName(ed.institution)),
      kind: "edu",
      tl: [y.short, shortName(ed.institution)],
      kicker: kicker("Education"),
      heading: y.label,
      sub: ed.degree,
      body: [ed.institution, ed.details].filter(Boolean).join(" · "),
      sign: { type: "green", title: shortName(ed.institution), sub: "Kampus ↑" },
    });
  }

  for (const job of [...data.experiences].reverse()) {
    const y = years(job.period);
    out.push({
      id: stopId(shortName(job.company)),
      kind: "job",
      tl: [y.short, shortName(job.company)],
      kicker: kicker(job.location || "Work"),
      heading: y.label,
      sub: `${job.role}, ${job.company}`,
      list: job.description.length ? { title: "What I did", items: job.description } : undefined,
      sign: { type: "green", title: shortName(job.company), sub: y.short },
    });
  }

  const cityMapOf = (ids: string[]) => {
    const { file, pins } = cityFile(ids);
    return { src: `/map/${file}`, w: MAP_W, h: MAP_H, pins: ids.map((id) => pins.find((p) => p.id === id)) };
  };
  /** one stop for a group of projects: a card each, and their screenshots on the set piece */
  const projectStop = (group: "client" | "side", id: string, tl: [string, string], where: string, heading: string, sub: string, sign: "screen" | "halte") => {
    const list = data.projects.filter((pr) => (pr.kind ?? "side") === group);
    if (!list.length) return;
    out.push({
      id,
      kind: "projects",
      tl,
      kicker: kicker(where),
      heading,
      sub,
      links: [{ label: "All projects", href: "/work/", primary: true }],
      cards: list.map((pr) => ({
        id: pr.id,
        no: `P/${pad(workOrder(data.projects).indexOf(pr) + 1)}`,
        title: pr.title,
        category: pr.year ?? pr.category,
        image: resolveImage(pr.image),
        tech: pr.tech.slice(0, 3),
        href: `/work/${pr.id}/`,
        role: pr.role,
        blurb: pr.description,
      })),
      map: sign === "screen" ? cityMapOf(list.map((pr) => pr.id)) : undefined,
      sign: { type: sign, shots: list.map((pr) => ({ title: pr.title, image: resolveImage(pr.image), href: `/work/${pr.id}/` })) },
    });
  };
  projectStop("client", "client-work", ["Work", "Client work"], "Layar tancap · Client work", "Client work", "Built at PT Multi Bit Group Asia", "screen");
  projectStop("side", "side-projects", ["Side", "Side projects"], "Halte · Side projects", "Side projects", "Built outside the office, with small teams.", "halte");

  out.push({
    id: "bengkel",
    kind: "garage",
    tl: ["Pit stop", "Bengkel"],
    kicker: kicker("Bengkel · Toolkit"),
    heading: "The workshop",
    sub: "Front end up front, back end under the hood.",
    sign: {
      type: "garage",
      back: known(["Python", "PostgreSQL", "Node.js", "Go", "PHP"]),
      front: known(["React.js", "Next.js", "Tailwind CSS", "TypeScript", "React Native"]),
    },
  });

  // a fighting game (src/scripts/fight.ts): a level opens when the one before it is beaten
  out.push({
    id: "tanding",
    kind: "panggung",
    tl: ["Boss fight", "Tanding"],
    kicker: kicker("Panggung · Five levels"),
    heading: "Tanding",
    sub: "Five everyday enemies of Jakarta. Beat one to unlock the next, and take what you win along.",
    levels,
    sign: { type: "panggung" },
  });

  out.push({
    id: "contact",
    kind: "park",
    tl: ["Now", "Contact"],
    kicker: kicker("Parkir · Contact"),
    heading: "Let's talk.",
    sub: "Open to full-stack and front-end roles, freelance builds and animation-heavy web work.",
    links: [
      { label: "WhatsApp ↗", href: whatsappHref(data), external: true, primary: true },
      { label: "Download CV", href: "/cv.pdf", download: "CV Muhammad Emirzaki.pdf" },
      { label: "LinkedIn ↗", href: p.linkedin, external: true },
      { label: "GitHub ↗", href: p.github, external: true },
    ],
    sign: { type: "parking" },
  });

  // the game after the last stop (src/scripts/senja.ts): to the finish, before the sun is down
  out.push({
    id: "kejar-senja",
    kind: "senja",
    tl: ["Last race", "Kejar senja"],
    kicker: kicker("Lampu merah · The last race"),
    heading: "Kejar senja",
    sub: "Chase the sunset: 3 km of jammed road to the finish, and the sun is your clock.",
    body: "Change lanes with ↑ ↓, the wheel or a swipe. Slip through a tight gap and the sun waits 3 seconds. Hit a bumper and you start again.",
    sign: { type: "lights" },
  });

  return out;
}

/** Where each project stands on the ride: the kilometre of its stop, and a link to it. */
export function projectStops(data: PortfolioData): Map<string, { km: string; href: string }> {
  const out = new Map<string, { km: string; href: string }>();
  for (const c of buildChapters(data).filter((c) => c.kind === "projects"))
    for (const card of c.cards ?? []) out.set(card.id, { km: c.kicker.split(" · ")[0], href: `/#${c.id}` });
  return out;
}
