"use server";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { notification, resume, user } from "@/db/schema";
import { audit } from "@/lib/audit";
import { assertUser } from "@/lib/session";
import { deleteObject } from "@/lib/storage";
import { run, UserError } from "./action";

export async function markAllNotificationsRead() {
  return run(async () => {
    const u = await assertUser();
    await db
      .update(notification)
      .set({ readAt: new Date() })
      .where(and(eq(notification.userId, u.id), isNull(notification.readAt)));
    revalidatePath("/dashboard", "layout");
  });
}

/** Permanently deletes the account: files first, then the user row (all user data cascades). */
export async function deleteAccount(confirmEmail: string) {
  return run(async () => {
    const u = await assertUser();
    if (confirmEmail.trim().toLowerCase() !== u.email.toLowerCase()) throw new UserError("Type your email exactly to confirm.");
    const files = await db.select({ key: resume.fileKey }).from(resume).where(eq(resume.userId, u.id));
    for (const f of files) await deleteObject(f.key).catch((e) => console.error("[account] delete object failed", e));
    await audit(u.id, "account.delete", { type: "user", id: u.id });
    await db.delete(user).where(eq(user.id, u.id));
  });
}
