"use server";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { resume } from "@/db/schema";
import { EVENTS, inngest } from "@/inngest/client";
import { parsedResumeSchema } from "@/lib/ai/schemas";
import { audit } from "@/lib/audit";
import { enforceRateLimit } from "@/lib/ratelimit";
import { sniffResumeType, ALLOWED_RESUME_TYPES } from "@/lib/resume-text";
import { assertUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { deleteObject, putObject } from "@/lib/storage";
import { run, UserError } from "./action";

const MAX_RESUMES = 10;

export async function uploadResume(form: FormData) {
  return run(async () => {
    const u = await assertUser();
    await enforceRateLimit("upload", u.id, 10, "1 h");
    const settings = await getSettings();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) throw new UserError("Choose a PDF or DOCX file.");
    if (file.size > settings.maxResumeSizeMb * 1024 * 1024) throw new UserError(`Files must be under ${settings.maxResumeSizeMb} MB.`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = sniffResumeType(bytes);
    if (!kind) throw new UserError("Only PDF and DOCX files are supported.");
    const [{ n }] = await db.select({ n: count() }).from(resume).where(eq(resume.userId, u.id));
    if (n >= MAX_RESUMES) throw new UserError(`You can keep up to ${MAX_RESUMES} resumes. Delete one first.`);

    const mime = Object.entries(ALLOWED_RESUME_TYPES).find(([, k]) => k === kind)![0];
    const key = `resumes/${u.id}/${crypto.randomUUID()}.${kind}`;
    await putObject(key, bytes, mime);
    const [created] = await db
      .insert(resume)
      .values({
        userId: u.id,
        fileKey: key,
        fileName: file.name.slice(0, 200),
        mimeType: mime,
        sizeBytes: file.size,
        isPrimary: n === 0,
      })
      .returning({ id: resume.id });
    await inngest.send({ name: EVENTS.resumeUploaded, data: { resumeId: created!.id } });
    await audit(u.id, "resume.upload", { type: "resume", id: created!.id });
    revalidatePath("/dashboard/resumes");
    return { id: created!.id };
  });
}

async function owned(userId: string, id: string) {
  const [r] = await db.select().from(resume).where(and(eq(resume.id, id), eq(resume.userId, userId)));
  if (!r) throw new UserError("Resume not found.");
  return r;
}

export async function setPrimaryResume(id: string) {
  return run(async () => {
    const u = await assertUser();
    await owned(u.id, id);
    await db.transaction(async (tx) => {
      await tx.update(resume).set({ isPrimary: false }).where(eq(resume.userId, u.id));
      await tx.update(resume).set({ isPrimary: true }).where(eq(resume.id, id));
    });
    revalidatePath("/dashboard/resumes");
  });
}

export async function deleteResume(id: string) {
  return run(async () => {
    const u = await assertUser();
    const r = await owned(u.id, id);
    await db.delete(resume).where(eq(resume.id, id));
    await deleteObject(r.fileKey).catch((e) => console.error("[resume] delete object failed", e));
    if (r.isPrimary) {
      const [next] = await db.select({ id: resume.id }).from(resume).where(eq(resume.userId, u.id)).limit(1);
      if (next) await db.update(resume).set({ isPrimary: true }).where(eq(resume.id, next.id));
    }
    await audit(u.id, "resume.delete", { type: "resume", id });
    revalidatePath("/dashboard/resumes");
  });
}

export async function reparseResume(id: string) {
  return run(async () => {
    const u = await assertUser();
    await enforceRateLimit("ai", u.id, 20, "1 h");
    await owned(u.id, id);
    await db.update(resume).set({ parseStatus: "PENDING", parseError: null }).where(eq(resume.id, id));
    await inngest.send({ name: EVENTS.resumeUploaded, data: { resumeId: id } });
    revalidatePath(`/dashboard/resumes/${id}`);
  });
}

/** Saves the user's corrections. The confirmed version is what every later AI step uses. */
export async function confirmResume(id: string, parsedJson: string) {
  return run(async () => {
    const u = await assertUser();
    const r = await owned(u.id, id);
    if (r.parseStatus !== "DONE") throw new UserError("Wait until the resume has been processed.");
    const parsed = parsedResumeSchema.parse(JSON.parse(parsedJson));
    await db.update(resume).set({ parsed, confirmedAt: new Date() }).where(eq(resume.id, id));
    revalidatePath(`/dashboard/resumes/${id}`);
    revalidatePath("/dashboard", "layout");
  });
}
