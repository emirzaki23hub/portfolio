import {
  portfolioData,
  type Experience,
  type Project,
  type Skill,
} from "@/data";

/**
 * Build-time Strapi client. Every request runs once per build (memoized), and
 * any failure falls back to the local data in src/data so a CMS outage never
 * breaks a deploy.
 */

const STRAPI_URL = (
  import.meta.env.STRAPI_URL ||
  import.meta.env.NEXT_PUBLIC_STRAPI_URL ||
  "https://cms.strapi-emir.my.id"
).replace(/\/$/, "");

const STRAPI_TOKEN: string | undefined = import.meta.env.STRAPI_API_TOKEN;

async function strapiGet<T>(query: string): Promise<T | null> {
  try {
    const res = await fetch(`${STRAPI_URL}/api/${query}`, {
      headers: {
        "Content-Type": "application/json",
        ...(STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {}),
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.warn(`[strapi] ${query.split("?")[0]} → HTTP ${res.status}, using local data`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    console.warn(`[strapi] ${query.split("?")[0]} → ${(err as Error).message}, using local data`);
    return null;
  }
}

/* ---------- helpers ---------- */

function mediaUrl(media: any): string | undefined {
  const url: string | undefined = media?.url ?? media?.data?.attributes?.url;
  if (!url) return undefined;
  return url.startsWith("http") ? url : `${STRAPI_URL}${url}`;
}

function formatMonth(d?: string | null): string {
  if (!d) return "";
  const date = new Date(d);
  return isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

const CATEGORY_MAP: Record<string, Project["category"]> = {
  frontend: "Frontend",
  fullstack: "Fullstack",
  mobile: "Creative",
  creative: "Creative",
};

/* ---------- mappers ---------- */

function mapProject(row: any, fallbackById: Map<string, Project>): Project {
  const key = slugify(String(row.slug ?? row.id));
  const fb = fallbackById.get(key);
  // fields only the local data has (kind, builtAt, team, liveLabel, cv) are kept
  return {
    ...fb,
    id: key,
    title: row.title ?? fb?.title ?? "",
    description: row.shortDescription || fb?.description,
    longDescription: row.fullDescription ?? fb?.longDescription,
    image: mediaUrl(row.featuredImage) ?? fb?.image,
    tech:
      Array.isArray(row.techStack) && row.techStack.length
        ? row.techStack
        : fb?.tech ?? [],
    category:
      CATEGORY_MAP[String(row.category ?? "").toLowerCase()] ??
      fb?.category ??
      "Frontend",
    year: row.year ? String(row.year) : fb?.year,
    role: row.role ?? fb?.role,
    liveUrl: row.liveUrl ?? fb?.liveUrl,
    githubUrl: row.githubUrl ?? fb?.githubUrl,
    featured: row.isFeatured ?? fb?.featured ?? false,
  };
}

/** Strapi has no CV wording: the local entry for the same company keeps it. */
function mapExperience(row: any): Experience {
  const start = formatMonth(row.startDate);
  const end = row.current ? "Present" : formatMonth(row.endDate);
  const company = String(row.company ?? "").toLowerCase();
  const local = portfolioData.experiences.find((e) => e.company.toLowerCase() === company);
  return {
    companyUrl: local?.companyUrl,
    cv: local?.cv,
    role: row.role ?? "",
    company: row.company ?? "",
    location: row.location ?? "",
    period: [start, end].filter(Boolean).join(" – "),
    description: Array.isArray(row.responsibilities) ? row.responsibilities : [],
  };
}

/**
 * Strapi stores names only, so levels come from the local data (a tool it does
 * not know gets none). Tools listed only there are kept, as with projects.
 */
function mapSkills(rows: any[]): Skill[] {
  const local = new Map(portfolioData.skills.map((s) => [s.name.toLowerCase(), s]));
  const out: Skill[] = [];
  for (const cat of rows) {
    for (const name of Array.isArray(cat.skills) ? cat.skills : []) {
      const key = String(name).toLowerCase();
      out.push({ name, category: cat.name, level: local.get(key)?.level });
      local.delete(key);
    }
  }
  return [...out, ...local.values()];
}

/* ---------- public API ---------- */

export type PortfolioData = typeof portfolioData;

async function load(): Promise<PortfolioData> {
  const [profileRes, projRes, expRes, skillRes] = await Promise.all([
    strapiGet<any>(`emirzaki-profile?populate=*`),
    strapiGet<any>(
      `emirzaki-projects?populate=featuredImage&sort=order:asc&pagination[pageSize]=100`
    ),
    strapiGet<any>(`emirzaki-experiences?sort=order:asc`),
    strapiGet<any>(`emirzaki-skills?sort=order:asc`),
  ]);

  const data: PortfolioData = structuredClone(portfolioData);

  const p = profileRes?.data;
  if (p) {
    data.personalInfo = {
      ...data.personalInfo,
      name: p.fullName ?? data.personalInfo.name,
      title: p.title ?? data.personalInfo.title,
      subtitle: p.tagline ?? data.personalInfo.subtitle,
      location: p.location ?? data.personalInfo.location,
      email: p.email ?? data.personalInfo.email,
      whatsapp: p.whatsappNumber
        ? `https://wa.me/${String(p.whatsappNumber).replace(/\D/g, "")}`
        : data.personalInfo.whatsapp,
      github: p.githubUrl || data.personalInfo.github,
      linkedin: p.linkedinUrl || data.personalInfo.linkedin,
      bio: p.bio ?? data.personalInfo.bio,
      detailedBio: p.bio ?? data.personalInfo.detailedBio,
    };
  }

  const projectRows: any[] = projRes?.data ?? [];
  if (projectRows.length) {
    const fallbackById = new Map(portfolioData.projects.map((pr) => [pr.id, pr]));
    const fromStrapi = projectRows.map((r) => mapProject(r, fallbackById));
    const ids = new Set(fromStrapi.map((pr) => pr.id));
    const extras = portfolioData.projects.filter((pr) => !ids.has(pr.id));
    data.projects = [...fromStrapi, ...extras];
  }

  const expRows: any[] = expRes?.data ?? [];
  if (expRows.length) data.experiences = expRows.map(mapExperience);

  const skillRows: any[] = skillRes?.data ?? [];
  if (skillRows.length) data.skills = mapSkills(skillRows);

  return data;
}

let cache: Promise<PortfolioData> | undefined;

/** Memoized: every page in one build shares the same fetch. */
export function getPortfolioData(): Promise<PortfolioData> {
  cache ??= load();
  return cache;
}
