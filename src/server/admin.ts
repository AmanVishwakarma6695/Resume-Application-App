"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { application, applicationBatch, integrationTierEnum, job, portal, portalTypeEnum, session, user } from "@/db/schema";
import { EVENTS, inngest } from "@/inngest/client";
import { transition } from "@/lib/applications/transition";
import { audit } from "@/lib/audit";
import { connectorFor } from "@/lib/jobs/registry";
import { syncPortal } from "@/lib/jobs/sync";
import { assertAdmin } from "@/lib/session";
import { settingsSchema, updateSettings } from "@/lib/settings";
import { run, UserError } from "./action";

/* ── Users ─────────────────────────────────────────── */

export async function setUserStatus(userId: string, status: "ACTIVE" | "DEACTIVATED" | "SUSPENDED") {
  return run(async () => {
    const admin = await assertAdmin();
    if (userId === admin.id) throw new UserError("You can't change your own account status.");
    const [target] = await db.select({ role: user.role }).from(user).where(eq(user.id, userId));
    if (!target) throw new UserError("User not found.");
    if (target.role === "super_admin" && admin.role !== "super_admin") throw new UserError("Only a super admin can change another super admin.");
    await db
      .update(user)
      .set(status === "ACTIVE" ? { banned: false, banReason: null, banExpires: null } : { banned: true, banReason: status })
      .where(eq(user.id, userId));
    if (status !== "ACTIVE") await db.delete(session).where(eq(session.userId, userId));
    await audit(admin.id, `user.${status.toLowerCase()}`, { type: "user", id: userId });
    revalidatePath("/admin/users");
  });
}

export async function setUserRole(userId: string, role: "user" | "admin") {
  return run(async () => {
    const admin = await assertAdmin();
    if (admin.role !== "super_admin") throw new UserError("Only a super admin can change roles.");
    if (userId === admin.id) throw new UserError("You can't change your own role.");
    await db.update(user).set({ role }).where(eq(user.id, userId));
    await audit(admin.id, "user.role", { type: "user", id: userId }, { role });
    revalidatePath(`/admin/users/${userId}`);
  });
}

/* ── Portals ───────────────────────────────────────── */

const portalSchema = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(portalTypeEnum.enumValues),
  tier: z.enum(integrationTierEnum.enumValues),
  rateLimitPerMin: z.coerce.number().int().min(1).max(600),
  config: z
    .string()
    .trim()
    .transform((s, ctx) => {
      try {
        const v = JSON.parse(s || "{}");
        if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error();
        return v as Record<string, unknown>;
      } catch {
        ctx.addIssue({ code: "custom", message: "Config must be a JSON object." });
        return z.NEVER;
      }
    }),
});

function checkPortal(data: z.infer<typeof portalSchema>) {
  const c = connectorFor(data.type);
  const err = c.validateConfig(data.config);
  if (err) throw new UserError(err);
  if (data.tier === "API" && !c.apply) throw new UserError(`${data.type} has no authorized submission API in this app yet. Use Assisted.`);
}

export async function savePortal(form: FormData) {
  return run(async () => {
    const admin = await assertAdmin();
    const id = form.get("id") ? String(form.get("id")) : null;
    const data = portalSchema.parse(Object.fromEntries(form));
    checkPortal(data);
    if (id) {
      await db.update(portal).set(data).where(eq(portal.id, id));
      await audit(admin.id, "portal.update", { type: "portal", id }, { name: data.name });
    } else {
      const [p] = await db.insert(portal).values(data).returning({ id: portal.id });
      await audit(admin.id, "portal.create", { type: "portal", id: p!.id }, { name: data.name });
    }
    revalidatePath("/admin/portals");
  });
}

export async function togglePortal(id: string, enabled: boolean) {
  return run(async () => {
    const admin = await assertAdmin();
    await db.update(portal).set({ enabled }).where(eq(portal.id, id));
    await audit(admin.id, enabled ? "portal.enable" : "portal.disable", { type: "portal", id });
    revalidatePath("/admin/portals");
  });
}

export async function syncPortalNow(id: string) {
  return run(async () => {
    const admin = await assertAdmin();
    const [p] = await db.select().from(portal).where(eq(portal.id, id));
    if (!p) throw new UserError("Portal not found.");
    const r = await syncPortal(p, { keywords: [], locations: [], limit: 500 });
    await audit(admin.id, "portal.sync", { type: "portal", id }, r);
    revalidatePath("/admin/portals");
    if (r.error) throw new UserError(`Sync failed: ${r.error}`);
    return r;
  });
}

export async function deletePortal(id: string) {
  return run(async () => {
    const admin = await assertAdmin();
    const [used] = await db
      .select({ id: application.id })
      .from(application)
      .innerJoin(job, eq(job.id, application.jobId))
      .where(eq(job.portalId, id))
      .limit(1);
    if (used) throw new UserError("This portal has applications. Disable it instead of deleting.");
    await db.delete(portal).where(eq(portal.id, id));
    await audit(admin.id, "portal.delete", { type: "portal", id });
    revalidatePath("/admin/portals");
  });
}

/* ── Automation ────────────────────────────────────── */

export async function adminStopBatch(batchId: string) {
  return run(async () => {
    const admin = await assertAdmin();
    await db.update(applicationBatch).set({ status: "STOPPED" }).where(eq(applicationBatch.id, batchId));
    await inngest.send({ name: EVENTS.batchStopped, data: { batchId } });
    const pending = await db
      .select({ id: application.id })
      .from(application)
      .where(and(eq(application.batchId, batchId), inArray(application.status, ["MATCHED", "AWAITING_APPROVAL", "IN_PROGRESS"])));
    for (const p of pending) await transition(p.id, "WITHDRAWN", "ADMIN", { message: "Stopped by an administrator" }).catch(() => undefined);
    await audit(admin.id, "batch.stop", { type: "batch", id: batchId });
    revalidatePath("/admin/automation");
  });
}

export async function adminRetry(applicationId: string) {
  return run(async () => {
    const admin = await assertAdmin();
    const [a] = await db.select().from(application).where(eq(application.id, applicationId));
    if (!a || a.status !== "FAILED") throw new UserError("Only failed applications can be retried.");
    await inngest.send({ name: EVENTS.applicationRun, data: { applicationId, batchId: a.batchId ?? "none" } });
    await audit(admin.id, "application.retry", { type: "application", id: applicationId });
    revalidatePath("/admin/automation");
  });
}

/* ── Settings ──────────────────────────────────────── */

export async function saveSettings(form: FormData) {
  return run(async () => {
    const admin = await assertAdmin();
    const raw = Object.fromEntries(form);
    const num = (k: string) => Number(raw[k]);
    const patch = settingsSchema.parse({
      matchThreshold: num("matchThreshold"),
      maxApplicationsPerBatch: num("maxApplicationsPerBatch"),
      dailyApplicationLimit: num("dailyApplicationLimit"),
      aiScoredJobsPerRun: num("aiScoredJobsPerRun"),
      companyCooldownDays: num("companyCooldownDays"),
      maxResumeSizeMb: num("maxResumeSizeMb"),
      aiModelPrimary: String(raw.aiModelPrimary ?? "").trim(),
      aiModelFast: String(raw.aiModelFast ?? "").trim(),
      emailNotifications: raw.emailNotifications === "on",
      automationEnabled: raw.automationEnabled === "on",
      signupsEnabled: raw.signupsEnabled === "on",
    });
    await updateSettings(patch);
    await audit(admin.id, "settings.update", undefined, patch);
    revalidatePath("/admin/settings");
  });
}
