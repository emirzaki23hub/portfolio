import type { PortfolioData } from "./strapi";

export const SITE = {
  url: "https://www.emirzaki.my.id",
  name: "Emirzaki",
  defaultTitle: "Emirzaki | Full-Stack Developer, Jakarta",
  defaultDescription:
    "Muhammad Emirzaki, full-stack developer in Jakarta. Fast, accessible interfaces with React and Next.js, and services in Node.js, Python, Go and PHP.",
  googleVerification: "WWXC6DYwfcRg9MReKOdWE4ko9lJ1w4zCnoEv7uM13HY",
  whatsappMessage:
    "Halo Emir, saya melihat portofolio Anda dan tertarik untuk berdiskusi mengenai proyek / peluang kerja sama.",
} as const;

export const NAV = [
  { href: "/", label: "Ride" },
  { href: "/work/", label: "Work" },
  { href: "/cv/", label: "CV" },
  { href: "/#contact", label: "Contact" },
] as const;

export function isActive(href: string, path: string) {
  if (href === "/") return path === "/";
  if (href.includes("#")) return false;
  return path.startsWith(href);
}

/**
 * The order of the work page: side projects first, then client work. Project
 * numbers (P/01) and previous/next on the case studies follow it everywhere.
 */
export function workOrder<T extends { kind?: "client" | "side" }>(projects: T[]): T[] {
  return [...projects.filter((p) => (p.kind ?? "side") === "side"), ...projects.filter((p) => p.kind === "client")];
}

export const pad = (n: number) => String(n).padStart(2, "0");

/** Cut at a word, with an ellipsis, so a long text fits where a search result shows it. */
export function clip(text: string, max: number) {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).replace(/[\s,;:.\-–—]*\S*$/, "") + "…";
}

export function whatsappHref(data: PortfolioData) {
  return `${data.personalInfo.whatsapp}?text=${encodeURIComponent(SITE.whatsappMessage)}`;
}

export function personJsonLd(data: PortfolioData) {
  const p = data.personalInfo;
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: p.name,
    jobTitle: p.title,
    url: SITE.url,
    email: `mailto:${p.email}`,
    address: { "@type": "PostalAddress", addressLocality: "Jakarta", addressCountry: "ID" },
    worksFor: data.experiences[0]
      ? { "@type": "Organization", name: data.experiences[0].company }
      : undefined,
    knowsAbout: data.skills.slice(0, 10).map((s) => s.name),
    sameAs: [p.github, p.linkedin].filter(Boolean),
  };
}
