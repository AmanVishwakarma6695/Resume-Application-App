import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ParsedResume, Tailored } from "@/lib/ai/schemas";

// Standard PDF fonts only cover WinAnsi; replace anything else so rendering never throws.
const safe = (s: string) =>
  s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");

/** Renders a clean one-column resume PDF from the confirmed resume, using tailored content when given. */
export async function renderResumePdf(base: ParsedResume, tailored?: Tailored | null): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const margin = 50;
  const width = 595.28 - margin * 2;
  let page: PDFPage = doc.addPage([595.28, 841.89]);
  let y = 841.89 - margin;

  const newPageIfNeeded = (h: number) => {
    if (y - h < margin) {
      page = doc.addPage([595.28, 841.89]);
      y = 841.89 - margin;
    }
  };
  const wrap = (text: string, f: PDFFont, size: number) => {
    const words = safe(text).split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (f.widthOfTextAtSize(next, size) > width) {
        if (line) lines.push(line);
        line = w;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  const text = (t: string, opts: { size?: number; f?: PDFFont; color?: [number, number, number]; indent?: number } = {}) => {
    const size = opts.size ?? 10;
    for (const l of wrap(t, opts.f ?? font, size)) {
      newPageIfNeeded(size + 4);
      page.drawText(l, { x: margin + (opts.indent ?? 0), y: y - size, size, font: opts.f ?? font, color: rgb(...(opts.color ?? [0.1, 0.1, 0.12])) });
      y -= size + 4;
    }
  };
  const heading = (t: string) => {
    y -= 8;
    text(t.toUpperCase(), { size: 11, f: bold, color: [0.25, 0.24, 0.75] });
    y -= 2;
  };

  text(base.fullName || "Candidate", { size: 20, f: bold });
  text([base.email, base.phone, base.location].filter(Boolean).join("  |  "), { size: 9, color: [0.35, 0.35, 0.4] });
  if (base.links.length) text(base.links.join("  |  "), { size: 9, color: [0.35, 0.35, 0.4] });

  const summary = tailored?.summary || base.summary;
  if (summary) {
    heading("Summary");
    text(summary);
  }
  const skills = tailored?.skills?.length ? tailored.skills : base.skills;
  if (skills.length) {
    heading("Skills");
    text(skills.join(", "));
  }
  const experience = tailored?.experience?.length ? tailored.experience : base.experience;
  if (experience.length) {
    heading("Experience");
    for (const e of experience) {
      y -= 2;
      text(`${e.title} - ${e.company}`, { f: bold, size: 10.5 });
      text(`${e.startDate} - ${e.endDate}`, { size: 9, color: [0.4, 0.4, 0.45] });
      for (const h of e.highlights) text(`- ${h}`, { indent: 8 });
    }
  }
  if (base.education.length) {
    heading("Education");
    for (const ed of base.education) text(`${ed.degree}${ed.field ? `, ${ed.field}` : ""} - ${ed.institution}${ed.year ? ` (${ed.year})` : ""}`);
  }
  if (base.certifications.length) {
    heading("Certifications");
    for (const c of base.certifications) text(`- ${c}`);
  }
  return doc.save();
}
