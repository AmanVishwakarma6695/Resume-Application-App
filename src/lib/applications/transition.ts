import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { application, applicationEvent, type ApplicationStatus } from "@/db/schema";
import { canTransition } from "./status";

export class TransitionError extends Error {
  constructor(from: ApplicationStatus, to: ApplicationStatus) {
    super(`Cannot move an application from ${from} to ${to}.`);
    this.name = "TransitionError";
  }
}

type Actor = "SYSTEM" | "USER" | "ADMIN";

/**
 * Moves one application to a new status and writes the event log row in the
 * same transaction. The `where status = from` guard makes concurrent updates
 * safe: if someone else changed it first, nothing is written and we return false.
 */
export async function transition(
  applicationId: string,
  to: ApplicationStatus,
  actor: Actor,
  opts: { message?: string; meta?: Record<string, unknown>; patch?: Partial<typeof application.$inferInsert>; expectedFrom?: ApplicationStatus } = {},
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select({ status: application.status })
      .from(application)
      .where(eq(application.id, applicationId))
      .for("update");
    if (!current) return false;
    const from = current.status;
    if (opts.expectedFrom && opts.expectedFrom !== from) return false;
    if (from === to) return true;
    if (!canTransition(from, to)) throw new TransitionError(from, to);
    const res = await tx
      .update(application)
      .set({ ...opts.patch, status: to, ...(to === "SUBMITTED" ? { submittedAt: new Date() } : {}) })
      .where(and(eq(application.id, applicationId), eq(application.status, from)))
      .returning({ id: application.id });
    if (res.length === 0) return false;
    await tx.insert(applicationEvent).values({
      applicationId,
      fromStatus: from,
      toStatus: to,
      actor,
      message: opts.message,
      meta: opts.meta ?? null,
    });
    return true;
  });
}
