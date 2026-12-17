import "server-only";
import { and, desc, eq, gte, inArray, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { application, applicationBatch, job, jobMatch, jobPreference, portal, profile, resume } from "@/db/schema";
import type { ParsedResume } from "@/lib/ai/schemas";
import { scoreJobs } from "@/lib/ai/match";
import { syncPortal } from "@/lib/jobs/sync";
import { prefilter } from "@/lib/matching";
import { getSettings } from "@/lib/settings";
import { transition } from "./transition";

export async function loadCandidate(userId: string, resumeId?: string | null) {
  const [prof] = await db.select().from(profile).where(eq(profile.userId, userId));
  const [pref] = await db.select().from(jobPreference).where(eq(jobPreference.userId, userId));
  const resumes = await db
    .select()
    .from(resume)
    .where(and(eq(resume.userId, userId), eq(resume.parseStatus, "DONE")))
    .orderBy(desc(resume.isPrimary), desc(resume.createdAt));
  const chosen = (resumeId && resumes.find((r) => r.id === resumeId)) || resumes[0];
  return { profile: prof ?? null, preference: pref ?? null, resume: chosen ?? null };
}

/** Step 1 of a batch: refresh jobs from the user's portals. */
export async function refreshJobsForUser(userId: string) {
  const { preference, resume: r } = await loadCandidate(userId);
  const parsed = r?.parsed as ParsedResume | undefined;
  const keywords = [...new Set([...(preference?.titles ?? []), ...(parsed?.suggestedRoles ?? [])])].slice(0, 6);
  const portals = await db.select().from(portal).where(eq(portal.enabled, true));
  const chosen = preference?.portalIds.length ? portals.filter((p) => preference.portalIds.includes(p.id)) : portals;
  const results = [];
  for (const p of chosen) {
    results.push({ portal: p.name, ...(await syncPortal(p, { keywords, locations: preference?.locations ?? [], limit: 100 })) });
  }
  return results;
}

/** Step 2: pre-filter, AI-score and shortlist jobs for one batch. */
export async function matchForBatch(batchId: string): Promise<{ shortlisted: number; scored: number }> {
  const [batch] = await db.select().from(applicationBatch).where(eq(applicationBatch.id, batchId));
  if (!batch) throw new Error("Batch not found");
  const settings = await getSettings();
  const { preference, resume: r } = await loadCandidate(batch.userId, batch.resumeId);
  if (!r?.parsed) throw new Error("No parsed resume available. Upload a resume and confirm the extracted details first.");
  const parsed = r.parsed as ParsedResume;

  // Exclusions: jobs already applied to, and companies applied to within the cool-down window.
  const since = new Date(Date.now() - settings.companyCooldownDays * 86_400_000);
  const previous = await db
    .select({ jobId: application.jobId, company: job.company, createdAt: application.createdAt, status: application.status })
    .from(application)
    .innerJoin(job, eq(job.id, application.jobId))
    .where(eq(application.userId, batch.userId));
  const appliedJobIds = previous.map((p) => p.jobId);
  const cooledCompanies = previous
    .filter((p) => p.createdAt >= since && p.status !== "WITHDRAWN")
    .map((p) => p.company);

  const portalIds = preference?.portalIds.length ? preference.portalIds : undefined;
  const candidates = await db
    .select({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      remote: job.remote,
      description: job.description,
      salaryMax: job.salaryMax,
      dedupeHash: job.dedupeHash,
      portalId: job.portalId,
    })
    .from(job)
    .innerJoin(portal, eq(portal.id, job.portalId))
    .where(
      and(
        eq(job.open, true),
        eq(portal.enabled, true),
        gte(job.updatedAt, new Date(Date.now() - 30 * 86_400_000)),
        portalIds ? inArray(job.portalId, portalIds) : undefined,
        appliedJobIds.length ? notInArray(job.id, appliedJobIds) : undefined,
      ),
    )
    .limit(2000);

  // Cross-portal duplicate removal: keep one job per dedupe hash.
  const seen = new Set<string>();
  const unique = candidates.filter((c) => (seen.has(c.dedupeHash) ? false : (seen.add(c.dedupeHash), true)));

  const shortlist = prefilter(
    unique,
    {
      titles: preference?.titles ?? [],
      suggestedRoles: parsed.suggestedRoles,
      skills: parsed.skills,
      locations: preference?.locations ?? [],
      workModes: preference?.workModes ?? [],
      minSalary: preference?.minSalary ?? null,
      excludedCompanies: cooledCompanies,
    },
    settings.aiScoredJobsPerRun,
  );

  const scores = await scoreJobs({
    model: settings.aiModelFast,
    resume: parsed,
    preferences: { titles: preference?.titles ?? [], locations: preference?.locations ?? [], workModes: preference?.workModes ?? [] },
    jobs: shortlist,
  });

  for (const s of scores) {
    const breakdown = { matchedSkills: s.matchedSkills, missingSkills: s.missingSkills };
    await db
      .insert(jobMatch)
      .values({ userId: batch.userId, jobId: s.jobId, score: s.score, breakdown, reason: s.reason })
      .onConflictDoUpdate({
        target: [jobMatch.userId, jobMatch.jobId],
        set: { score: s.score, breakdown, reason: s.reason, updatedAt: new Date() },
      });
  }

  // Preferred companies get a small boost when ranking (never above 100).
  const preferred = new Set((preference?.companies ?? []).map((c) => c.toLowerCase()));
  const byId = new Map(shortlist.map((j) => [j.id, j]));
  const top = scores
    .filter((s) => s.score >= settings.matchThreshold)
    .map((s) => ({ ...s, rank: s.score + (preferred.has(byId.get(s.jobId)?.company.toLowerCase() ?? "") ? 5 : 0) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, Math.min(batch.requestedCount, settings.maxApplicationsPerBatch));

  const portalTier = new Map((await db.select({ id: portal.id, tier: portal.tier }).from(portal)).map((p) => [p.id, p.tier]));
  for (const s of top) {
    const j = byId.get(s.jobId);
    const [created] = await db
      .insert(application)
      .values({
        batchId,
        userId: batch.userId,
        jobId: s.jobId,
        resumeId: r.id,
        matchScore: s.score,
        status: "MATCHED",
        tier: (j && portalTier.get(j.portalId)) ?? "ASSISTED",
      })
      .onConflictDoNothing()
      .returning({ id: application.id });
    if (created) {
      await transition(created.id, "AWAITING_APPROVAL", "SYSTEM", { message: `Matched at ${s.score}%` });
    }
  }

  await db
    .update(applicationBatch)
    .set({ status: "AWAITING_APPROVAL", resumeId: r.id })
    .where(eq(applicationBatch.id, batchId));
  return { shortlisted: top.length, scored: scores.length };
}
