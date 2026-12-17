import { z } from "zod";

/** Structured resume. Shared by the AI parser, the review form and the tailoring step. */
export const parsedResumeSchema = z.object({
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  location: z.string(),
  summary: z.string(),
  totalExperienceYears: z.number(),
  skills: z.array(z.string()),
  experience: z.array(
    z.object({
      company: z.string(),
      title: z.string(),
      startDate: z.string(),
      endDate: z.string(),
      highlights: z.array(z.string()),
    }),
  ),
  education: z.array(
    z.object({
      institution: z.string(),
      degree: z.string(),
      field: z.string(),
      year: z.string(),
    }),
  ),
  certifications: z.array(z.string()),
  suggestedRoles: z.array(z.string()),
  links: z.array(z.string()),
});
export type ParsedResume = z.infer<typeof parsedResumeSchema>;

export const resumeScoreSchema = z.object({
  score: z.number().int(),
  strengths: z.array(z.string()),
  missing: z.array(z.string()),
  suggestions: z.array(z.string()),
});
export type ResumeScore = z.infer<typeof resumeScoreSchema>;

export const matchResultSchema = z.object({
  results: z.array(
    z.object({
      jobId: z.string(),
      score: z.number().int(),
      matchedSkills: z.array(z.string()),
      missingSkills: z.array(z.string()),
      reason: z.string(),
    }),
  ),
});
export type MatchResult = z.infer<typeof matchResultSchema>["results"][number];

export const tailoredSchema = z.object({
  summary: z.string(),
  skills: z.array(z.string()),
  experience: z.array(
    z.object({
      company: z.string(),
      title: z.string(),
      startDate: z.string(),
      endDate: z.string(),
      highlights: z.array(z.string()),
    }),
  ),
  coverLetter: z.string(),
  screeningAnswers: z.array(z.object({ question: z.string(), answer: z.string() })),
});
export type Tailored = z.infer<typeof tailoredSchema>;
