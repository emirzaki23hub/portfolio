import type { APIRoute } from "astro";
import { getPortfolioData } from "@/lib/strapi";
import { buildCv } from "@/lib/cv";
import { renderCvPdf } from "@/lib/cvpdf";

/** The CV as a PDF, printed at build time from the same data as the site and /cv/. */
export const GET: APIRoute = async () => {
  const pdf = await renderCvPdf(buildCv(await getPortfolioData()));
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf" } });
};
