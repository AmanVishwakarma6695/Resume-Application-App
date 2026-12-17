import "server-only";
import { and, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { application, applicationEvent, job, jobPreference, notification, portal, profile, resume, user } from "@/db/schema";
import { SUBMITTED_STATES } from "@/lib/applications/status";
import { profileCompletion } from "@/lib/profile-completion";

export async function getUnreadCount(userId: string) {
  const [r] = await db
    .select({ n: count() })
    .from(notification)
    .where(and(eq(notification.userId, userId), isNull(notification.readAt)));
  return r?.n ?? 0;
}

export async function getProfileBundle(userId: string) {
  const [[u], [p], [pref], resumes] = await Promise.all([
    db.select().from(user).where(eq(user.id, userId)),
    db.select().from(profile).where(eq(profile.userId, userId)),
    db.select().from(jobPreference).where(eq(jobPreference.userId, userId)),
    db.select().from(resume).where(eq(resume.userId, userId)).orderBy(desc(resume.isPrimary), desc(resume.createdAt)),
  ]);
  const completion = profileCompletion({
    user: u ?? {},
    profile: p ?? null,
    preference: pref ?? null,
    hasConfirmedResume: resumes.some((r) => r.confirmedAt),
  });
  return { user: u!, profile: p ?? null, preference: pref ?? null, resumes, completion };
}

export async function getUserStats(userId: string) {
  const rows = await db
    .select({ status: application.status, n: count() })
    .from(application)
    .where(eq(application.userId, userId))
    .groupBy(application.status);
  const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Record<string, number>;
  const total = rows.reduce((s, r) => s + r.n, 0);
  const submitted = SUBMITTED_STATES.reduce((s, k) => s + (by[k] ?? 0), 0);
  const failed = by.FAILED ?? 0;
  const pending = (by.ACTION_REQUIRED ?? 0) + (by.IN_PROGRESS ?? 0) + (by.AWAITING_APPROVAL ?? 0);
  const attempted = submitted + failed;
  return {
    total,
    submitted,
    failed,
    pending,
    actionRequired: by.ACTION_REQUIRED ?? 0,
    interviews: by.INTERVIEW ?? 0,
    successRate: attempted ? Math.round((submitted / attempted) * 100) : null,
    byStatus: by,
  };
}

export async function getApplicationsByDimension(userId: string) {
  const byPortal = await db
    .select({ name: portal.name, n: count() })
    .from(application)
    .innerJoin(job, eq(job.id, application.jobId))
    .innerJoin(portal, eq(portal.id, job.portalId))
    .where(and(eq(application.userId, userId), inArray(application.status, SUBMITTED_STATES)))
    .groupBy(portal.name)
    .orderBy(desc(count()));
  const byDay = await db
    .select({ day: sql<string>`to_char(date_trunc('day', ${application.submittedAt}), 'YYYY-MM-DD')`, n: count() })
    .from(application)
    .where(and(eq(application.userId, userId), sql`${application.submittedAt} > now() - interval '30 days'`))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  return { byPortal, byDay };
}

export async function getRecentActivity(userId: string, limit = 8) {
  return db
    .select({
      id: applicationEvent.id,
      at: applicationEvent.createdAt,
      to: applicationEvent.toStatus,
      message: applicationEvent.message,
      applicationId: application.id,
      title: job.title,
      company: job.company,
    })
    .from(applicationEvent)
    .innerJoin(application, eq(application.id, applicationEvent.applicationId))
    .innerJoin(job, eq(job.id, application.jobId))
    .where(eq(application.userId, userId))
    .orderBy(desc(applicationEvent.createdAt))
    .limit(limit);
}
