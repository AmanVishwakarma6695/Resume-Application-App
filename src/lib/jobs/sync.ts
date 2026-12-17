import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { job, portal } from "@/db/schema";
import { connectorFor } from "./registry";
import type { PortalRecord, SearchQuery } from "./types";
import { dedupeHash } from "./util";

export function toPortalRecord(p: typeof portal.$inferSelect): PortalRecord {
  return { id: p.id, name: p.name, type: p.type, config: (p.config ?? {}) as Record<string, unknown>, tier: p.tier };
}

/** Pulls jobs from one portal and upserts them. Records success/failure on the portal row for the admin panel. */
export async function syncPortal(p: typeof portal.$inferSelect, q: SearchQuery): Promise<{ count: number; error?: string }> {
  const record = toPortalRecord(p);
  try {
    const jobs = await connectorFor(p.type).search(record, q);
    for (const j of jobs) {
      const values = {
        portalId: p.id,
        externalId: j.externalId,
        title: j.title.slice(0, 300),
        company: j.company.slice(0, 200),
        location: j.location?.slice(0, 200) ?? null,
        remote: j.remote,
        salaryMin: j.salaryMin,
        salaryMax: j.salaryMax,
        salaryCurrency: j.salaryCurrency,
        description: j.description.slice(0, 50_000),
        applyUrl: j.applyUrl,
        postedAt: j.postedAt && !Number.isNaN(j.postedAt.getTime()) ? j.postedAt : null,
        dedupeHash: dedupeHash(j.company, j.title, j.location),
        open: true,
      };
      await db
        .insert(job)
        .values(values)
        .onConflictDoUpdate({ target: [job.portalId, job.externalId], set: { ...values, updatedAt: new Date() } });
    }
    await db.update(portal).set({ lastSyncAt: new Date(), lastError: null }).where(eq(portal.id, p.id));
    return { count: jobs.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .update(portal)
      .set({ lastError: message.slice(0, 500), errorCount: sql`${portal.errorCount} + 1` })
      .where(eq(portal.id, p.id));
    return { count: 0, error: message };
  }
}
