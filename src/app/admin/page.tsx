import { count, eq, inArray, sql } from "drizzle-orm";
import { PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { db } from "@/db";
import { application, applicationBatch, portal, session, user } from "@/db/schema";
import { SUBMITTED_STATES } from "@/lib/applications/status";

export default async function AdminOverview() {
  const [[users], [active], [apps], [submitted], [failed], [portals], [running], daily] = await Promise.all([
    db.select({ n: count() }).from(user),
    db.select({ n: sql<number>`count(distinct ${session.userId})::int` }).from(session).where(sql`${session.updatedAt} > now() - interval '7 days'`),
    db.select({ n: count() }).from(application),
    db.select({ n: count() }).from(application).where(inArray(application.status, SUBMITTED_STATES)),
    db.select({ n: count() }).from(application).where(eq(application.status, "FAILED")),
    db.select({ n: count() }).from(portal).where(eq(portal.enabled, true)),
    db.select({ n: count() }).from(applicationBatch).where(inArray(applicationBatch.status, ["DISCOVERING", "RUNNING"])),
    db
      .select({ day: sql<string>`to_char(date_trunc('day', ${application.createdAt}), 'DD Mon')`, n: count() })
      .from(application)
      .where(sql`${application.createdAt} > now() - interval '14 days'`)
      .groupBy(sql`date_trunc('day', ${application.createdAt})`)
      .orderBy(sql`date_trunc('day', ${application.createdAt})`),
  ]);
  const metrics = [
    ["Total users", users?.n ?? 0],
    ["Active users (7 days)", active?.n ?? 0],
    ["Total applications", apps?.n ?? 0],
    ["Successful applications", submitted?.n ?? 0],
    ["Failed applications", failed?.n ?? 0],
    ["Active job portals", portals?.n ?? 0],
    ["Running batches", running?.n ?? 0],
  ] as const;
  const max = Math.max(1, ...daily.map((d) => d.n));

  return (
    <>
      <PageTitle title="Platform overview" />
      <Panel className="grid grid-cols-2 divide-line sm:grid-cols-4 lg:grid-cols-7 lg:divide-x">
        {metrics.map(([label, value]) => (
          <div key={label} className="px-4 py-4">
            <p className="text-xs text-ink-soft">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </Panel>
      <Panel className="mt-6">
        <PanelHeader title="Applications created per day" description="Last 14 days" />
        {daily.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">No applications in the last 14 days.</p>
        ) : (
          <div className="flex h-48 items-end gap-2 px-5 pb-2 pt-5" role="img" aria-label="Bar chart of applications per day">
            {daily.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs tabular-nums text-ink-soft">{d.n}</span>
                <div className="w-full rounded-t bg-brand" style={{ height: `${(d.n / max) * 120}px` }} />
                <span className="text-[11px] text-ink-faint">{d.day}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}
