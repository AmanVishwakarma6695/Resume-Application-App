import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { application, applicationBatch, job, portal, profile, resume, user } from "@/db/schema";
import type { ParsedResume } from "@/lib/ai/schemas";
import { tailorApplication } from "@/lib/ai/tailor";
import { connectorFor } from "@/lib/jobs/registry";
import { toPortalRecord } from "@/lib/jobs/sync";
import { notifyUser } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { renderResumePdf } from "@/lib/pdf";
import { transition } from "./transition";

export type RunOutcome = "SUBMITTED" | "ACTION_REQUIRED" | "FAILED" | "SKIPPED";

async function load(applicationId: string) {
  const [row] = await db
    .select({ app: application, job, portal, batch: applicationBatch })
    .from(application)
    .innerJoin(job, eq(job.id, application.jobId))
    .innerJoin(portal, eq(portal.id, job.portalId))
    .leftJoin(applicationBatch, eq(applicationBatch.id, application.batchId))
    .where(eq(application.id, applicationId));
  return row;
}

/** Step A: re-check the job, tailor the resume + cover letter, and store them. */
export async function prepareApplication(applicationId: string): Promise<{ ok: boolean; reason?: string; warnings?: string[] }> {
  const row = await load(applicationId);
  if (!row) return { ok: false, reason: "Application not found" };
  if (row.batch && (row.batch.status === "STOPPED" || row.batch.status === "PAUSED")) {
    return { ok: false, reason: `Batch ${row.batch.status.toLowerCase()}` };
  }
  const settings = await getSettings();
  if (!settings.automationEnabled) return { ok: false, reason: "Automation is paused by the administrator." };

  const started = await transition(applicationId, "IN_PROGRESS", "SYSTEM", {
    message: "Preparing application",
    patch: { attempts: row.app.attempts + 1 },
  });
  if (!started) return { ok: false, reason: "Application is no longer pending" };

  // Is the job still open?
  const connector = connectorFor(row.portal.type);
  if (connector.isOpen) {
    const open = await connector.isOpen(toPortalRecord(row.portal), row.job.externalId, row.job.applyUrl).catch(() => true);
    if (!open) {
      await db.update(job).set({ open: false }).where(eq(job.id, row.job.id));
      await transition(applicationId, "FAILED", "SYSTEM", { message: "The job posting has closed.", patch: { lastError: "Job closed" } });
      return { ok: false, reason: "Job closed" };
    }
  }

  const [r] = row.app.resumeId ? await db.select().from(resume).where(eq(resume.id, row.app.resumeId)) : [];
  const [prof] = await db.select().from(profile).where(eq(profile.userId, row.app.userId));
  if (!r?.parsed) {
    await transition(applicationId, "FAILED", "SYSTEM", { message: "No parsed resume.", patch: { lastError: "No parsed resume" } });
    return { ok: false, reason: "No parsed resume" };
  }

  const { tailored, warnings } = await tailorApplication({
    model: settings.aiModelPrimary,
    resume: r.parsed as ParsedResume,
    profile: {
      noticePeriodDays: prof?.noticePeriodDays ?? null,
      expectedSalary: prof?.expectedSalary ?? null,
      salaryCurrency: prof?.salaryCurrency ?? "INR",
    },
    job: { title: row.job.title, company: row.job.company, location: row.job.location, description: row.job.description },
  });
  await db
    .update(application)
    .set({ tailoredResume: tailored, coverLetter: tailored.coverLetter })
    .where(eq(application.id, applicationId));
  return { ok: true, warnings };
}

/** Step B: submit through the portal's tier, recording proof. Never reports success without evidence. */
export async function submitApplication(applicationId: string): Promise<RunOutcome> {
  const row = await load(applicationId);
  if (!row || row.app.status !== "IN_PROGRESS") return "SKIPPED";
  const connector = connectorFor(row.portal.type);

  if (row.portal.tier === "API" && connector.apply) {
    const [u] = await db.select().from(user).where(eq(user.id, row.app.userId));
    const [prof] = await db.select().from(profile).where(eq(profile.userId, row.app.userId));
    const parsed = (row.app.resumeId ? (await db.select().from(resume).where(eq(resume.id, row.app.resumeId)))[0]?.parsed : null) as ParsedResume | null;
    const pdf = parsed ? await renderResumePdf(parsed, row.app.tailoredResume as never) : null;
    const result = await connector.apply(
      toPortalRecord(row.portal),
      { ...row.job, postedAt: row.job.postedAt },
      {
        candidate: {
          name: u?.name ?? "",
          email: u?.email ?? "",
          phone: u?.phone ?? null,
          location: u?.location ?? null,
          linkedinUrl: prof?.linkedinUrl ?? null,
        },
        resumePdf: pdf,
        coverLetter: row.app.coverLetter ?? "",
        answers: ((row.app.tailoredResume as { screeningAnswers?: { question: string; answer: string }[] } | null)?.screeningAnswers ?? []),
      },
    );
    if (result.outcome === "SUBMITTED") {
      await transition(applicationId, "SUBMITTED", "SYSTEM", { message: "Submitted via portal API", patch: { proof: result.proof } });
      return "SUBMITTED";
    }
    if (result.outcome === "ACTION_REQUIRED") {
      await transition(applicationId, "ACTION_REQUIRED", "SYSTEM", { message: result.reason });
      return "ACTION_REQUIRED";
    }
    await transition(applicationId, "FAILED", "SYSTEM", { message: result.reason, patch: { lastError: result.reason } });
    if (result.retryable) throw new Error(result.reason);
    return "FAILED";
  }

  // Tier B (browser) and Tier C (assisted): everything is prepared; the user completes the final click.
  const reason =
    row.portal.tier === "BROWSER"
      ? "Ready to submit. The browser worker is not connected, so please submit on the employer's page."
      : "Ready to submit. Open the employer's page, paste your tailored details, then confirm here.";
  await transition(applicationId, "ACTION_REQUIRED", "SYSTEM", { message: reason });
  return "ACTION_REQUIRED";
}

/** Called after each task: closes the batch and sends the summary once nothing is pending. */
export async function finalizeBatchIfDone(batchId: string) {
  const pending = await db
    .select({ id: application.id })
    .from(application)
    .where(and(eq(application.batchId, batchId), inArray(application.status, ["AWAITING_APPROVAL", "IN_PROGRESS"])));
  if (pending.length > 0) return false;
  const [batch] = await db.select().from(applicationBatch).where(eq(applicationBatch.id, batchId));
  if (!batch || batch.status === "DONE" || batch.status === "STOPPED") return false;
  await db.update(applicationBatch).set({ status: "DONE" }).where(eq(applicationBatch.id, batchId));
  const apps = await db.select({ status: application.status }).from(application).where(eq(application.batchId, batchId));
  const count = (s: string) => apps.filter((a) => a.status === s).length;
  await notifyUser(batch.userId, {
    type: "batch_done",
    title: "Your application batch is ready",
    body: `${count("SUBMITTED")} submitted, ${count("ACTION_REQUIRED")} ready for your final click, ${count("FAILED")} failed.`,
    href: "/dashboard/applications",
    email: true,
  });
  return true;
}
