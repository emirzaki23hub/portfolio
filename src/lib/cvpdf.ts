/**
 * The CV as an A4 PDF, set in the PDF's own Helvetica (no font to embed, so
 * it stays small), with live links and entries that never break across a page.
 * Spacing follows the print styles of /cv/: margins between blocks collapse,
 * as they do in CSS.
 */
import PDFDocument from "pdfkit";
import type { CvDocument, CvItem, Span } from "./cv";

const MM = 72 / 25.4;
const M = { top: 12 * MM, bottom: 11 * MM, left: 16 * MM, right: 16 * MM };
const NAVY = "#1f4e79";
const LINK = "#1f4e8c";
const TEXT = "#222222";
const SUB = "#555555";
const BODY = 8.9;
const LH = 1.26;
const INDENT = 14;

interface Run {
  text: string;
  font?: "Helvetica" | "Helvetica-Bold" | "Helvetica-Oblique";
  size?: number;
  color?: string;
  url?: string;
}
type Style = Omit<Run, "text">;

export function renderCvPdf(cv: CvDocument): Promise<Buffer> {
  const pdf = new PDFDocument({
    size: "A4",
    margins: M,
    lang: "en",
    displayTitle: true,
    info: {
      Title: cv.title,
      Author: cv.author,
      Subject: cv.headline,
      Keywords: cv.skills.map((s) => s.items).join(", "),
    },
  });
  const chunks: Buffer[] = [];
  pdf.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((ok) => pdf.on("end", () => ok(Buffer.concat(chunks))));

  const X = M.left;
  const W = pdf.page.width - M.left - M.right;
  const bottom = () => pdf.page.height - M.bottom;

  const style = (r: Style) =>
    pdf
      .font(r.font ?? "Helvetica")
      .fontSize(r.size ?? BODY)
      .fillColor(r.color ?? TEXT);
  /** the gap that makes each line `lh` times the size apart, in the current font */
  const lineGap = (size: number, lh: number) => size * lh - pdf.currentLineHeight(true);

  /* margins between blocks collapse: the larger of the two is kept */
  let pending = 0;
  const space = (top: number) => {
    pdf.y += Math.max(pending, top);
    pending = 0;
  };

  /** a paragraph of runs, from the current y */
  function para(runs: Run[], x = X, width = W, lh = LH) {
    runs = runs.filter((r) => r.text);
    runs.forEach((r, i) => {
      style(r);
      const opts = { width, lineGap: lineGap(r.size ?? BODY, lh), continued: i < runs.length - 1, link: r.url ?? null };
      if (i === 0) pdf.text(r.text, x, pdf.y, opts);
      else pdf.text(r.text, opts);
    });
  }
  function height(runs: Run[], width = W, lh = LH) {
    if (!runs.length) return 0;
    style(runs[0]);
    return pdf.heightOfString(runs.map((r) => r.text).join(""), { width, lineGap: lineGap(runs[0].size ?? BODY, lh) });
  }
  const spans = (s: Span[], base: Style = {}, link = LINK): Run[] =>
    s.map((x) => ({ ...base, text: x.text, url: x.url, font: x.bold ? "Helvetica-Bold" : base.font, color: x.url ? link : base.color }));
  const joined = (s: Span[]): Run[] => spans(s.flatMap((x, i) => (i ? [{ text: " | " }, x] : [x])));
  /** start a new page when the next `h` points would not fit on this one */
  const keep = (h: number) => {
    if (pdf.y + h > bottom()) {
      pdf.addPage();
      pending = 0;
    }
  };

  /* ---- an entry: heading, the line under it, bullets, stack ---- */
  const parts = (it: CvItem) => ({
    head: spans(it.head, { font: "Helvetica-Bold", size: 9.2, color: TEXT }, NAVY),
    sub: [{ text: it.sub, font: "Helvetica-Oblique", size: 8.6, color: SUB }] as Run[],
    tech: (it.tech ? [{ text: "Tech: ", font: "Helvetica-Bold" }, { text: it.tech }] : []) as Run[],
  });
  const itemHeight = (it: CvItem) => {
    const { head, sub, tech } = parts(it);
    let h = 4 + height(head) + (it.sub ? height(sub) : 0);
    if (it.bullets.length) h += 2 + it.bullets.reduce((n, b) => n + 0.5 + height([{ text: b }], W - INDENT), 0);
    if (tech.length) h += height(tech, W - INDENT);
    return h;
  };
  function entry(it: CvItem) {
    keep(itemHeight(it));
    const { head, sub, tech } = parts(it);
    space(4);
    para(head);
    if (it.sub) para(sub);
    if (it.bullets.length) space(2);
    for (const b of it.bullets) {
      space(0.5);
      // a disc, as the browser draws one, centred on the x-height
      pdf.circle(X + 5.2, pdf.y + BODY * 0.47, BODY * 0.15).fillColor(TEXT).fill();
      para([{ text: b }], X + INDENT, W - INDENT);
      pending = 0.5;
    }
    if (tech.length) {
      space(0);
      para(tech, X + INDENT, W - INDENT);
    }
  }

  /* ---- a section heading, kept with what follows it ---- */
  function section(title: string, next = 0) {
    const run: Run = { text: title.toUpperCase(), font: "Helvetica-Bold", size: 10.5, color: NAVY };
    keep(7 + height([run]) + 1.5 + 4 + next);
    space(7);
    para([run]);
    pdf.y += 1.5 - lineGap(10.5, LH) / 2;
    pdf.moveTo(X, pdf.y).lineTo(X + W, pdf.y).lineWidth(0.75).strokeColor(NAVY).stroke();
    pdf.y += 0.75;
    pending = 3.5;
  }
  const plain = (runs: Run[]) => {
    space(0);
    para(runs);
  };

  /* ---- the page ---- */
  pdf.y = M.top;
  para([{ text: cv.name, font: "Helvetica-Bold", size: 21, color: NAVY }], X, W, 1.1);
  pdf.y += 2;
  para([{ text: cv.headline, font: "Helvetica-Bold", size: 10.4 }]);
  for (const line of cv.contact) para(joined(line));

  section("Professional summary");
  plain([{ text: cv.summary }]);

  section("Technical skills");
  for (const s of cv.skills) plain([{ text: `${s.label}: `, font: "Helvetica-Bold" }, { text: s.items }]);

  section("Work experience", itemHeight(cv.experience[0]));
  cv.experience.forEach(entry);

  section("Selected projects", itemHeight(cv.projects[0]));
  cv.projects.forEach(entry);

  if (cv.education.length) {
    section("Education", 2 * BODY * LH);
    for (const ed of cv.education) plain(spans(ed));
  }
  if (cv.certifications.length) {
    section("Certification", BODY * LH);
    for (const c of cv.certifications) plain([{ text: c }]);
  }

  pdf.end();
  return done;
}
