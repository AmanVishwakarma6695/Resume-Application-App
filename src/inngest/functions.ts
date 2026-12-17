import { NonRetriableError } from "inngest";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { application, applicationBatch, portal, resume } from "@/db/schema";
import { parseResume, scoreResume } from "@/lib/ai/resume";
import { AIRefusalError, AIUnavailableError } from "@/lib/ai/claude";
import { matchForBatch, refreshJobsForUser } from "@/lib/applications/discover";
import { finalizeBatchIfDone, prepareApplication, submitApplication } from "@/lib/applications/engine";
import { transition } from "@/lib/applications/transition";
import { syncPortal } from "@/lib/jobs/sync";
import { notifyUser } from "@/lib/notify";
import { extractText, sniffResumeType } from "@/lib/resume-text";
import { getSettings } from "@/lib/settings";
import { getObjectBytes } from "@/lib/storage";
import { EVENTS, inngest } from "./client";

const fatal = (err: unknown) =>
  err instanceof AIUnavailableError || err instanceof AIRefusalError ? new NonRetriableError(err.message, { cause: err }) : err;

/* ── Resume parsing ─────────────────────────────────────────────── */
export const parseResumeFn = inngest.createFunction(
  {
    id: "parse-resume",
    triggers: [{ event: EVENTS.resumeUploaded }],
    retries: 3,
    concurrency: [{ limit: 5 }],
    onFailure: async ({ event, error }) => {
      const { resumeId } = z.object({ resumeId: z.string() }).parse(event.data.event.data);
      await db.update(resume).set({ parseStatus: "FAILED", parseError: error.message.slice(0, 500) }).where(eq(resume.id, resumeId));
    },
  },
  async ({ event, step }) => {
    const { resumeId } = z.object({ resumeId: z.string() }).parse(event.data);

    const meta = await step.run("mark-processing", async () => {
      const [r] = await db.update(resume).set({ parseStatus: "PROCESSING", parseError: null }).where(eq(resume.id, resumeId)).returning();
      if (!r) throw new NonRetriableError("Resume not found");
      return { userId: r.userId, fileKey: r.fileKey, fileName: r.fileName };
    });

    const parsed = await step.run("extract-with-ai", async () => {
      const settings = await getSettings();
      const bytes = await getObjectBytes(meta.fileKey);
      const kind = sniffResumeType(bytes);
      if (!kind) throw new NonRetriableError("Unsupported file type");
      try {
        // Claude reads PDFs natively (layout, columns, tables). DOCX goes in as extracted text.
        return kind === "pdf"
          ? await parseResume({ model: settings.aiModelPrimary, pdf: bytes })
          : await parseResume({ model: settings.aiModelPrimary, text: await extractText(bytes, kind) });
      } catch (err) {
        throw fatal(err);
      }
    });

    const score = await step.run("score-resume", async () => {
      const settings = await getSettings();
      try {
        return await scoreResume(settings.aiModelFast, parsed);
      } catch (err) {
        throw fatal(err);
      }
    });

    await step.run("save", async () => {
      await db
        .update(resume)
        .set({ parsed, parseStatus: "DONE", score: score.score, scoreNotes: score })
        .where(eq(resume.id, resumeId));
      await notifyUser(meta.userId, {
        type: "resume_processed",
        title: "Your resume has been processed",
        body: `We read "${meta.fileName}" and found ${parsed.skills.length} skills. Please review the extracted details.`,
        href: `/dashboard/resumes/${resumeId}`,
        email: true,
      });
    });
    return { skills: parsed.skills.length, score: score.score };
  },
);

/* ── Discovery + matching for a new batch ───────────────────────── */
export const discoverBatchFn = inngest.createFunction(
  {
    id: "discover-batch",
    triggers: [{ event: EVENTS.batchCreated }],
    retries: 2,
    concurrency: [{ limit: 1, key: "event.data.userId" }],
    onFailure: async ({ event, error }) => {
      const { batchId, userId } = z.object({ batchId: z.string(), userId: z.string() }).parse(event.data.event.data);
      await db.update(applicationBatch).set({ status: "FAILED", error: error.message.slice(0, 500) }).where(eq(applicationBatch.id, batchId));
      await notifyUser(userId, {
        type: "batch_failed",
        title: "We couldn't finish finding jobs",
        body: error.message.slice(0, 300),
        href: "/dashboard/apply",
      });
    },
  },
  async ({ event, step }) => {
    const { batchId, userId } = z.object({ batchId: z.string(), userId: z.string() }).parse(event.data);
    const sync = await step.run("refresh-jobs", () => refreshJobsForUser(userId));
    const result = await step.run("match-jobs", async () => {
      try {
        return await matchForBatch(batchId);
      } catch (err) {
        throw fatal(err);
      }
    });
    await step.run("notify", () =>
      notifyUser(userId, {
        type: "matches_ready",
        title: result.shortlisted ? `${result.shortlisted} matching jobs are ready for review` : "No strong matches this time",
        body: result.shortlisted
          ? "Review the shortlist, untick anything you don't want, then confirm to apply."
          : "Try adding more job titles or locations in your preferences, or lower the match threshold.",
        href: `/dashboard/apply/${batchId}`,
        email: result.shortlisted > 0,
      }),
    );
    return { sync, ...result };
  },
);

/* ── User approved the shortlist: fan out one task per application ─ */
export const approveBatchFn = inngest.createFunction(
  { id: "approve-batch", triggers: [{ event: EVENTS.batchApproved }], retries: 2 },
  async ({ event, step }) => {
    const { batchId } = z.object({ batchId: z.string() }).parse(event.data);
    const ids = await step.run("collect", async () => {
      const rows = await db
        .select({ id: application.id, selected: application.selected })
        .from(application)
        .where(and(eq(application.batchId, batchId), eq(application.status, "AWAITING_APPROVAL")));
      for (const r of rows.filter((x) => !x.selected)) {
        await transition(r.id, "WITHDRAWN", "USER", { message: "Not selected on the confirmation screen" });
      }
      return rows.filter((r) => r.selected).map((r) => r.id);
    });
    if (ids.length === 0) {
      await step.run("finalize-empty", () => finalizeBatchIfDone(batchId));
      return { queued: 0 };
    }
    await step.sendEvent(
      "fan-out",
      ids.map((applicationId) => ({ name: EVENTS.applicationRun, data: { applicationId, batchId } })),
    );
    return { queued: ids.length };
  },
);

/* ── One application = one durable task with its own retries and logs ─ */
export const runApplicationFn = inngest.createFunction(
  {
    id: "run-application",
    triggers: [{ event: EVENTS.applicationRun }],
    retries: 3,
    concurrency: [{ limit: 3, key: "event.data.batchId" }, { limit: 20 }],
    cancelOn: [{ event: EVENTS.batchStopped, match: "data.batchId" }],
    onFailure: async ({ event, error }) => {
      const { applicationId, batchId } = z.object({ applicationId: z.string(), batchId: z.string() }).parse(event.data.event.data);
      try {
        await transition(applicationId, "FAILED", "SYSTEM", { message: error.message.slice(0, 300), patch: { lastError: error.message.slice(0, 500) } });
      } catch {
        // Already moved on (e.g. withdrawn) — nothing to do.
      }
      await finalizeBatchIfDone(batchId);
    },
  },
  async ({ event, step }) => {
    const { applicationId, batchId } = z.object({ applicationId: z.string(), batchId: z.string() }).parse(event.data);
    const prepared = await step.run("prepare", async () => {
      try {
        return await prepareApplication(applicationId);
      } catch (err) {
        throw fatal(err);
      }
    });
    let outcome: string = "SKIPPED";
    if (prepared.ok) {
      outcome = await step.run("submit", () => submitApplication(applicationId));
    }
    await step.run("finalize", () => finalizeBatchIfDone(batchId));
    return { outcome, ...prepared };
  },
);

/* ── Scheduled refresh of every enabled portal (every 6 hours) ──── */
export const syncPortalsFn = inngest.createFunction(
  { id: "sync-portals", triggers: [{ cron: "TZ=Asia/Kolkata 0 */6 * * *" }], retries: 1 },
  async ({ step }) => {
    const portals = await step.run("list", () => db.select({ id: portal.id }).from(portal).where(eq(portal.enabled, true)));
    const results = [];
    for (const p of portals) {
      results.push(
        await step.run(`sync-${p.id}`, async () => {
          const [row] = await db.select().from(portal).where(eq(portal.id, p.id));
          return row ? syncPortal(row, { keywords: [], locations: [], limit: 500 }) : { count: 0 };
        }),
      );
    }
    return results;
  },
);

export const functions = [parseResumeFn, discoverBatchFn, approveBatchFn, runApplicationFn, syncPortalsFn];
