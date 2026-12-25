/**
 * The CV, made from the site's own data: /cv/ shows it and /cv.pdf prints it,
 * both from buildCv, so a project or job added to src/data is on the site and
 * in the CV at the next build. What only the CV says (summary, skill groups,
 * government and private work, certifications) lives in data.cv.
 */
import type { PortfolioData } from "./strapi";
import type { CvEntry } from "@/data";
import { SITE } from "./site";

/** A run of text, linked or bold. */
export interface Span {
  text: string;
  url?: string;
  bold?: boolean;
}

export interface CvItem {
  /** the heading: a title, or role and company */
  head: Span[];
  /** a project title link is set in the heading colour */
  linked: boolean;
  /** what it is, where and when, joined by " | " */
  sub: string;
  bullets: string[];
  tech: string;
}

export interface CvDocument {
  name: string;
  headline: string;
  /** two lines of contacts */
  contact: Span[][];
  summary: string;
  skills: { label: string; items: string }[];
  experience: CvItem[];
  projects: CvItem[];
  education: Span[][];
  certifications: string[];
  /** for the PDF's properties */
  title: string;
  author: string;
}

/** joined by " | "; a date range never breaks before its dash */
const join = (parts: (string | undefined)[]) =>
  parts
    .filter(Boolean)
    .join(" | ")
    .replace(/ – /g, "\u00a0– ");
const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function item(e: CvEntry, title: string): CvItem {
  const url = e.url || undefined;
  return {
    head: [{ text: title, url }],
    linked: Boolean(url),
    sub: join([e.context, e.period, e.team, e.note]),
    bullets: e.bullets ?? [],
    tech: (e.tech ?? []).join(", "),
  };
}

export function buildCv(data: PortfolioData): CvDocument {
  const p = data.personalInfo;
  const cv = data.cv;

  const experience = data.experiences.map((x): CvItem => {
    const c = x.cv ?? {};
    return {
      head: [{ text: `${c.role ?? x.role} — ` }, { text: x.company, url: x.companyUrl }],
      linked: false,
      sub: join([c.location ?? x.location, c.type, c.period ?? x.period]),
      bullets: c.bullets ?? x.description,
      tech: (c.tech ?? []).join(", "),
    };
  });

  // the site's projects in the site's order; cv: false leaves one out
  const fromSite = data.projects.flatMap((pr) => {
    if (pr.cv === false) return [];
    const e = pr.cv ?? {};
    return [
      item(
        {
          ...e,
          url: e.url === false ? false : (e.url ?? pr.liveUrl),
          context: e.context ?? pr.description,
          period: e.period ?? pr.year,
          bullets: e.bullets ?? (pr.longDescription ? [pr.longDescription] : []),
          tech: e.tech ?? pr.tech,
        },
        e.title ?? pr.title,
      ),
    ];
  });

  return {
    name: p.name.toUpperCase(),
    headline: cv.headline,
    contact: [
      [{ text: p.location }, { text: p.phone }, { text: p.email, url: `mailto:${p.email}` }],
      [
        { text: bare(SITE.url), url: SITE.url },
        { text: bare(p.linkedin), url: p.linkedin },
        { text: bare(p.github), url: p.github },
      ],
    ],
    summary: cv.summary,
    skills: cv.skills.map((s) => ({ label: s.label, items: s.items.join(", ") })),
    experience,
    projects: [...cv.projects.map((e) => item(e, e.title ?? "")), ...fromSite],
    education: data.education.map((ed) => [
      { text: ed.institution.replace(/\s*\([^)]*\)$/, ""), bold: true },
      { text: ` — ${join([ed.degree, ed.details?.replace("GPA:", "GPA"), ed.period])}` },
    ]),
    certifications: cv.certifications.map((c) => `${c.name} — ${c.issuer} | ${c.date}`),
    title: `${p.name} - ${p.title}`,
    author: p.name,
  };
}
