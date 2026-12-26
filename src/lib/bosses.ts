/**
 * Tanding: boss fights against real problems from the work on this site, at their
 * own stop of the ride and on /tanding/. Each boss is the hard part of one project,
 * and its story after the K.O. is that project's own text, so nothing here claims
 * more than the case study. Only work the site shows: nothing from the projects
 * that are in the CV only.
 */
import type { PortfolioData } from "@/lib/strapi";

export type BossId = "megapixel" | "surge" | "jank" | "php";

export interface Boss {
  id: BossId;
  name: string;
  /** where it comes from ("From …"): a case study, or this site */
  from: { title: string; href: string; cta: string };
  /** what it is, in a line */
  threat: string;
  /** its moves, and how to get past them */
  moves: string[];
  /** Emir's special move against it */
  fix: string;
  /** the line under the K.O.: how it went in real life */
  koLine: string;
  /** the real story, in paragraphs */
  story: string[];
  /** its colour on the card */
  color: string;
}

const paras = (text?: string) => (text ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

/** The bosses, in order. One whose project the site does not have (a slug changed in the CMS) stays out. */
export function bossesFrom(data: PortfolioData): Boss[] {
  const project = (id: string) => {
    const pr = data.projects.find((p) => p.id === id);
    return pr && { title: pr.title, href: `/work/${pr.id}/`, cta: "Read the case study", story: paras(pr.longDescription) };
  };
  const owiu = project("owiu-design");
  const kahf = project("detik-detik-berkahf");
  const mmi = project("mitsubishi-motors-indonesia");
  const all: (Boss | undefined)[] = [
    owiu && {
      id: "megapixel",
      name: "Megapixel",
      from: owiu,
      threat: "Full-bleed photography on every page, and every photo wants to load first.",
      moves: ["Throws full-size photos: block them, or jump", "Shoves with its frame up close"],
      fix: "Keep it quick",
      koLine: "Quick and smooth on every device, photos and all.",
      story: owiu.story,
      color: "#e8b65a",
    },
    kahf && {
      id: "surge",
      name: "The Surge",
      from: kahf,
      threat: "A month of visitors, and they all come at once.",
      moves: ["Charges across the floor: jump over it", "Sends visitors running at you: hit them first"],
      fix: "Ready for a crowd",
      koLine: "A web app, easy to reach and ready for a crowd.",
      story: kahf.story,
      color: "#86dcc4",
    },
    {
      id: "jank",
      name: "Jank 25",
      from: { title: "this site", href: "/", cta: "Take the ride" },
      threat: "Moving vector scenery that Safari redrew on every frame: the ride ran at 25 fps.",
      moves: ["Skips frames and turns up behind you", "Sends a repaint wave that freezes you: jump it"],
      fix: "Bitmaps",
      koLine: "The scenery is saved as bitmaps, and only bitmaps move.",
      story: [
        "The first build of the ride on this site ran at 25 frames a second in Safari. Safari redrew the moving vector scenery on every frame, and blurs on anything that moved cost it as much again.",
        "So the scenery is drawn as SVG when the site is built and saved as bitmaps, nothing that moves has a filter, and every layer moves by transform only.",
      ],
      color: "#5ee7df",
    },
    mmi && {
      id: "php",
      name: "Legacy PHP",
      from: mmi,
      threat: "A front end built on years of PHP, and it still guards the back end.",
      moves: ["Spaghetti punch: slow, and it hurts", "Slams the floor: jump the shockwave"],
      fix: "App Router",
      koLine: "The front end moved to Next.js, still talking to the PHP back end.",
      story: mmi.story,
      color: "#b9a6ff",
    },
  ];
  return all.filter((b): b is Boss => !!b);
}
