import "server-only";
import { structured } from "./claude";
import { matchResultSchema, type MatchResult, type ParsedResume } from "./schemas";

const SYSTEM = `You score how well a candidate fits each job, from 0 to 100.
Scoring guide: 90+ near-perfect fit; 75-89 strong; 60-74 partial; below 60 weak.
Weigh: required skills present in the candidate's skills (most important), years of experience vs the job's requirement, seniority/title fit, location or remote fit.
Only list matchedSkills that appear in BOTH the job and the candidate's skills. missingSkills are job requirements the candidate lacks.
reason: one short sentence a candidate can read. Return one result for every job id given, using the exact ids.`;

export type JobForScoring = { id: string; title: string; company: string; location: string | null; remote: boolean; description: string };

export async function scoreJobs(input: {
  model: string;
  resume: ParsedResume;
  preferences: { titles: string[]; locations: string[]; workModes: string[] };
  jobs: JobForScoring[];
}): Promise<MatchResult[]> {
  if (input.jobs.length === 0) return [];
  const out: MatchResult[] = [];
  // Score in chunks to keep each request small and fast.
  for (let i = 0; i < input.jobs.length; i += 10) {
    const chunk = input.jobs.slice(i, i + 10);
    const jobsText = chunk
      .map(
        (j) =>
          `<job id="${j.id}">\nTitle: ${j.title}\nCompany: ${j.company}\nLocation: ${j.location ?? "n/a"}${j.remote ? " (remote)" : ""}\n${j.description.slice(0, 4000)}\n</job>`,
      )
      .join("\n");
    const res = await structured({
      model: input.model,
      schema: matchResultSchema,
      system: SYSTEM,
      effort: "low",
      content: `<candidate>\n${JSON.stringify({
        skills: input.resume.skills,
        totalExperienceYears: input.resume.totalExperienceYears,
        recentTitles: input.resume.experience.slice(0, 3).map((e) => e.title),
        suggestedRoles: input.resume.suggestedRoles,
        preferences: input.preferences,
      })}\n</candidate>\n${jobsText}`,
    });
    const ids = new Set(chunk.map((j) => j.id));
    for (const r of res.results) {
      if (ids.has(r.jobId)) out.push({ ...r, score: Math.max(0, Math.min(100, Math.round(r.score))) });
    }
  }
  return out;
}
