import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { application, applicationEvent, jobPreference, notification, profile, resume, user } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** Data portability: everything we hold about the signed-in user, as JSON. */
export async function GET() {
  const u = await getSessionUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const [[account], [prof], [pref], resumes, apps, notes] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, phone: user.phone, location: user.location, createdAt: user.createdAt }).from(user).where(eq(user.id, u.id)),
    db.select().from(profile).where(eq(profile.userId, u.id)),
    db.select().from(jobPreference).where(eq(jobPreference.userId, u.id)),
    db.select().from(resume).where(eq(resume.userId, u.id)),
    db.select().from(application).where(eq(application.userId, u.id)),
    db.select().from(notification).where(eq(notification.userId, u.id)),
  ]);
  const events = apps.length
    ? await db.select().from(applicationEvent).where(inArray(applicationEvent.applicationId, apps.map((a) => a.id)))
    : [];
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), account, profile: prof, preferences: pref, resumes, applications: apps, events, notifications: notes }, null, 2);
  return new Response(body, {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="my-job-assistant-data.json"', "Cache-Control": "no-store" },
  });
}
