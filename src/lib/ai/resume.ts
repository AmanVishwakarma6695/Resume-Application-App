import "server-only";
import { structured, pdfBlock } from "./claude";
import { parsedResumeSchema, resumeScoreSchema, type ParsedResume, type ResumeScore } from "./schemas";

const PARSE_SYSTEM = `You extract structured data from resumes for a job-application platform.
Rules:
- Copy facts exactly as written. Never guess, infer employers, invent dates, or add skills that are not in the document.
- Use an empty string or empty list when a field is absent.
- totalExperienceYears: sum of professional experience in years (one decimal). 0 if none.
- skills: concrete technical and professional skills mentioned anywhere (tools, languages, frameworks, methods). Deduplicate.
- suggestedRoles: 3 to 6 job titles this person is realistically qualified for today, based only on their actual experience and skills.
- Dates as written (e.g. "Jan 2021", "2019", "Present").`;

export async function parseResume(input: { model: string; pdf?: Uint8Array; text?: string }): Promise<ParsedResume> {
  const content = input.pdf
    ? [pdfBlock(input.pdf), { type: "text" as const, text: "Extract this resume." }]
    : `Extract this resume:\n\n<resume>\n${input.text ?? ""}\n</resume>`;
  return structured({ model: input.model, schema: parsedResumeSchema, system: PARSE_SYSTEM, content, effort: "medium" });
}

const SCORE_SYSTEM = `You review resumes for job seekers and give an honest quality score from 0 to 100.
Judge: clarity, quantified achievements, relevant skills, completeness (contact, dates, education), and formatting signals.
Return 2-5 strengths, the most important missing items, and concrete suggestions. Be specific and kind.`;

export async function scoreResume(model: string, parsed: ParsedResume): Promise<ResumeScore> {
  const r = await structured({
    model,
    schema: resumeScoreSchema,
    system: SCORE_SYSTEM,
    content: `<resume_json>\n${JSON.stringify(parsed)}\n</resume_json>`,
    effort: "low",
  });
  return { ...r, score: Math.max(0, Math.min(100, r.score)) };
}
