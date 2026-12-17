"use server";
import { and, count, eq, gte, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { application, applicationBatch, resume, type ApplicationStatus } from "@/db/schema";
import { EVENTS, inngest } from "@/inngest/client";
import { USER_SETTABLE } from "@/lib/applications/status";
import { transition } from "@/lib/applications/transition";
import { audit } from "@/lib/audit";
import { enforceRateLimit } from "@/lib/ratelimit";
import { assertUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { run, UserError } from "./action";

export async function startBatch(input: { count: number; resumeId: string }) {
  return run(async () => {
    const u = await assertUser();
    if (!u.emailVerified) throw new UserError("Verify your email before applying.");
    await enforceRateLimit("batch", u.id, 5, "1 h");
    const settings = await getSettings();
    if (!settings.automationEnabled) throw new UserError("Applying is paused for maintenance. Please try again later.");
    const n = z.number().int().min(1).max(settings.maxApplicationsPerBatch).parse(input.count);

    const [r] = await db.select().from(resume).where(and(eq(resume.id, input.resumeId), eq(resume.userId, u.id)));
    if (!r) throw new UserError("Choose a resume.");
    if (r.parseStatus !== "DONE" || !r.confirmedAt) throw new UserError("Review and confirm this resume's details first.");

    const running = await db
      .select({ id: applicationBatch.id })
      .from(applicationBatch)
      .where(and(eq(applicationBatch.userId, u.id), inArray(applicationBatch.status, ["DISCOVERING", "RUNNING"])));
    if (running.length) throw new UserError("You already have a batch in progress. Wait for it to finish or stop it.");

    const dayAgo = new Date(Date.now() - 86_400_000);
    const [{ today }] = await db
      .select({ today: count() })
      .from(application)
      .where(and(eq(application.userId, u.id), gte(application.createdAt, dayAgo)));
    if (today + n > settings.dailyApplicationLimit) {
      throw new UserError(`Daily limit reached: you can prepare ${Math.max(0, settings.dailyApplicationLimit - today)} more today.`);
    }

    const [batch] = await db
      .insert(applicationBatch)
      .values({ userId: u.id, requestedCount: n, resumeId: r.id })
      .returning({ id: applicationBatch.id });
    await inngest.send({ name: EVENTS.batchCreated, data: { batchId: batch!.id, userId: u.id } });
    await audit(u.id, "batch.create", { type: "batch", id: batch!.id }, { count: n });
    return { batchId: batch!.id };
  });
}

async function ownedBatch(userId: string, batchId: string) {
  const [b] = await db.select().from(applicationBatch).where(and(eq(applicationBatch.id, batchId), eq(applicationBatch.userId, userId)));
  if (!b) throw new UserError("Batch not found.");
  return b;
}

export async function setSelected(applicationId: string, selected: boolean) {
  return run(async () => {
    const u = await assertUser();
    await db
      .update(application)
      .set({ selected })
      .where(and(eq(application.id, applicationId), eq(application.userId, u.id), eq(application.status, "AWAITING_APPROVAL")));
  });
}

export async function approveBatch(batchId: string, consent: boolean) {
  return run(async () => {
    const u = await assertUser();
    if (!consent) throw new UserError("Please confirm that we may prepare and submit these applications on your behalf.");
    const b = await ownedBatch(u.id, batchId);
    if (b.status !== "AWAITING_APPROVAL") throw new UserError("This batch is not waiting for approval.");
    const updated = await db
      .update(applicationBatch)
      .set({ status: "RUNNING", consentAt: new Date() })
      .where(and(eq(applicationBatch.id, batchId), eq(applicationBatch.status, "AWAITING_APPROVAL")))
      .returning({ id: applicationBatch.id });
    if (!updated.length) throw new UserError("This batch was already confirmed.");
    await inngest.send({ name: EVENTS.batchApproved, data: { batchId } });
    await audit(u.id, "batch.approve", { type: "batch", id: batchId });
    revalidatePath(`/dashboard/apply/${batchId}`);
  });
}

export async function stopBatch(batchId: string) {
  return run(async () => {
    const u = await assertUser();
    const b = await ownedBatch(u.id, batchId);
    if (!["DISCOVERING", "AWAITING_APPROVAL", "RUNNING", "PAUSED"].includes(b.status)) throw new UserError("This batch has already finished.");
    await db.update(applicationBatch).set({ status: "STOPPED" }).where(eq(applicationBatch.id, batchId));
    await inngest.send({ name: EVENTS.batchStopped, data: { batchId } });
    const pending = await db
      .select({ id: application.id })
      .from(application)
      .where(and(eq(application.batchId, batchId), inArray(application.status, ["MATCHED", "AWAITING_APPROVAL", "IN_PROGRESS"])));
    for (const p of pending) {
      await transition(p.id, "WITHDRAWN", "USER", { message: "Batch stopped by user" }).catch(() => undefined);
    }
    await audit(u.id, "batch.stop", { type: "batch", id: batchId });
    revalidatePath(`/dashboard/apply/${batchId}`);
  });
}

async function ownedApp(userId: string, id: string) {
  const [a] = await db.select().from(application).where(and(eq(application.id, id), eq(application.userId, userId)));
  if (!a) throw new UserError("Application not found.");
  return a;
}

/** Tier C: the user tells us they completed the submission on the employer's site. */
export async function confirmSubmitted(applicationId: string, reference: string) {
  return run(async () => {
    const u = await assertUser();
    const a = await ownedApp(u.id, applicationId);
    if (a.status !== "ACTION_REQUIRED") throw new UserError("Only applications waiting for you can be confirmed.");
    const ref = z.string().trim().max(200).parse(reference);
    await transition(applicationId, "SUBMITTED", "USER", {
      message: "You confirmed the submission on the employer's site",
      patch: { proof: { method: "user_confirmed", reference: ref || null, confirmedAt: new Date().toISOString() } },
    });
    revalidatePath(`/dashboard/applications/${applicationId}`);
    revalidatePath("/dashboard/applications");
  });
}

export async function updateApplicationStatus(applicationId: string, status: ApplicationStatus) {
  return run(async () => {
    const u = await assertUser();
    if (!USER_SETTABLE.includes(status)) throw new UserError("You can't set that status manually.");
    await ownedApp(u.id, applicationId);
    await transition(applicationId, status, "USER", { message: "Updated by you" });
    revalidatePath(`/dashboard/applications/${applicationId}`);
    revalidatePath("/dashboard/applications");
  });
}

export async function retryApplication(applicationId: string) {
  return run(async () => {
    const u = await assertUser();
    await enforceRateLimit("retry", u.id, 20, "1 h");
    const a = await ownedApp(u.id, applicationId);
    if (a.status !== "FAILED") throw new UserError("Only failed applications can be retried.");
    await inngest.send({ name: EVENTS.applicationRun, data: { applicationId, batchId: a.batchId ?? "none" } });
    revalidatePath(`/dashboard/applications/${applicationId}`);
  });
}
