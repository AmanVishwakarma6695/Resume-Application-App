import "server-only";
import { structured } from "./claude";
import { tailoredSchema, type ParsedResume, type Tailored } from "./schemas";
import { factGuard } from "./fact-guard";

const SYSTEM = `You tailor a candidate's resume and write a cover letter for one specific job.
Hard rules — breaking any of them is a failure:
1. Use ONLY facts present in the candidate's resume JSON. Never invent employers, titles, dates, degrees, certifications, metrics or skills.
2. You may reorder, rephrase and emphasise existing highlights to match the job, and drop irrelevant ones.
3. "skills" must be a subset of the candidate's skills, ordered by relevance to the job.
4. Keep every experience entry's company, title, startDate and endDate exactly as given.
5. Cover letter: 180-260 words, specific to the company and role, first person, no clichés, no placeholders.
6. screeningAnswers: answer up to 5 likely screening questions (notice period, experience with key skills, work authorisation if stated, salary only if given) from the facts only; if a fact is unknown answer "Not specified".`;

export type TailorInput = {
  model: string;
  resume: ParsedResume;
  profile: { noticePeriodDays: number | null; expectedSalary: number | null; salaryCurrency: string };
  job: { title: string; company: string; location: string | null; description: string };
};

export async function tailorApplication(input: TailorInput): Promise<{ tailored: Tailored; warnings: string[] }> {
  const tailored = await structured({
    model: input.model,
    schema: tailoredSchema,
    system: SYSTEM,
    effort: "medium",
    content: `<candidate_resume>\n${JSON.stringify(input.resume)}\n</candidate_resume>
<candidate_profile>\n${JSON.stringify(input.profile)}\n</candidate_profile>
<job>\nTitle: ${input.job.title}\nCompany: ${input.job.company}\nLocation: ${input.job.location ?? "Not stated"}\n\n${input.job.description.slice(0, 20_000)}\n</job>`,
  });
  const { cleaned, warnings } = factGuard(input.resume, tailored);
  return { tailored: cleaned, warnings };
}
