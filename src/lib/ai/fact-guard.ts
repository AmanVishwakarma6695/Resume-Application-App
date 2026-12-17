import type { ParsedResume, Tailored } from "./schemas";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#.]/g, "");

/**
 * Deterministic safety net run after every AI tailoring call.
 * Removes any skill or experience entry that is not in the source resume and
 * restores original company/title/dates, so a model mistake can never put an
 * invented fact in front of an employer.
 */
export function factGuard(source: ParsedResume, out: Tailored): { cleaned: Tailored; warnings: string[] } {
  const warnings: string[] = [];
  const knownSkills = new Map(source.skills.map((s) => [norm(s), s]));

  const skills: string[] = [];
  for (const s of out.skills) {
    const original = knownSkills.get(norm(s));
    if (original) {
      if (!skills.includes(original)) skills.push(original);
    } else {
      warnings.push(`Removed skill not found in resume: "${s}"`);
    }
  }

  const experience: Tailored["experience"] = [];
  for (const e of out.experience) {
    const match = source.experience.find((x) => norm(x.company) === norm(e.company));
    if (!match) {
      warnings.push(`Removed experience at unknown company: "${e.company}"`);
      continue;
    }
    if (norm(match.title) !== norm(e.title) || match.startDate !== e.startDate || match.endDate !== e.endDate) {
      warnings.push(`Restored original title/dates for ${match.company}`);
    }
    experience.push({ ...e, company: match.company, title: match.title, startDate: match.startDate, endDate: match.endDate });
  }

  return { cleaned: { ...out, skills, experience }, warnings };
}
