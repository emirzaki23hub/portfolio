import type { ImageMetadata } from "astro";
import { slugify, type PortfolioData } from "./strapi";
import { resolveImage } from "./images";
import { pad, whatsappHref } from "./site";

/**
 * The home page is one ride through Jakarta at dusk. Each chapter is one stop:
 * start, school and jobs in order (the experience), then all the projects at
 * one stop of their own, the workshop and the parking.
 */

export type Sign =
  | { type: "none" }
  | { type: "green"; title: string; sub: string }
  /** an open-air cinema screen (layar tancap) showing the projects */
  | { type: "screen"; shots: { title: string; image?: ImageMetadata | string; href: string }[] }
  /** names of the tools shown on the engine and on the body (Workshop.astro) */
  | { type: "garage"; back: string[]; front: string[] }
  | { type: "parking" };

export interface Chapter {
  id: string;
  kind: "intro" | "edu" | "job" | "projects" | "garage" | "park";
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
  cards?: { id: string; no: string; title: string; category: string; image?: ImageMetadata | string; tech: string[]; href: string }[];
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

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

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
    body: "Hop on: an evening ride across Jakarta, where every stop is a chapter of my work.",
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

  if (data.projects.length) {
    out.push({
      id: "projects",
      kind: "projects",
      tl: ["Work", "Projects"],
      kicker: kicker("Layar tancap · Projects"),
      heading: "Selected work",
      sub: "Things I have built with teams and clients, each with its own case study.",
      links: [{ label: "All projects", href: "/work/", primary: true }],
      cards: data.projects.map((pr, i) => ({
        id: pr.id,
        no: `P/${pad(i + 1)}`,
        title: pr.title,
        category: pr.category,
        image: resolveImage(pr.image),
        tech: pr.tech.slice(0, 3),
        href: `/work/${pr.id}/`,
      })),
      sign: { type: "screen", shots: data.projects.map((pr) => ({ title: pr.title, image: resolveImage(pr.image), href: `/work/${pr.id}/` })) },
    });
  }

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

  return out;
}

/** Where the projects stand on the ride: the kilometre of their stop, and a link to it. */
export function projectStops(data: PortfolioData): Map<string, { km: string; href: string }> {
  const stop = buildChapters(data).find((c) => c.kind === "projects");
  if (!stop) return new Map();
  const at = { km: stop.kicker.split(" · ")[0], href: `/#${stop.id}` };
  return new Map(data.projects.map((pr) => [pr.id, at]));
}
