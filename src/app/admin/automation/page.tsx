import { desc, eq, inArray } from "drizzle-orm";
import { ActionButton } from "@/components/action-form";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { db } from "@/db";
import { application, applicationBatch, job, portal, user } from "@/db/schema";
import { getSettings } from "@/lib/settings";
import { formatDate } from "@/lib/utils";
import { adminRetry, adminStopBatch } from "@/server/admin";

export const metadata = { title: "Automation" };

export default async function AutomationPage() {
  const [settings, batches, failed, portalErrors] = await Promise.all([
    getSettings(),
    db
      .select({ b: applicationBatch, email: user.email })
      .from(applicationBatch)
      .innerJoin(user, eq(user.id, applicationBatch.userId))
      .where(inArray(applicationBatch.status, ["DISCOVERING", "AWAITING_APPROVAL", "RUNNING", "PAUSED"]))
      .orderBy(desc(applicationBatch.createdAt))
      .limit(50),
    db
      .select({ a: application, j: job, email: user.email })
      .from(application)
      .innerJoin(job, eq(job.id, application.jobId))
      .innerJoin(user, eq(user.id, application.userId))
      .where(eq(application.status, "FAILED"))
      .orderBy(desc(application.updatedAt))
      .limit(50),
    db.select().from(portal).where(eq(portal.enabled, true)),
  ]);
  const broken = portalErrors.filter((p) => p.lastError);

  return (
    <>
      <PageTitle
        title="Automation"
        description="Background tasks run on Inngest. Open its dashboard for step-by-step execution logs."
        action={settings.automationEnabled ? <Badge tone="good">Automation on</Badge> : <Badge tone="bad">Automation paused</Badge>}
      />
      <div className="space-y-6">
        <Panel>
          <PanelHeader title="Active batches" />
          <ul className="divide-y divide-line text-sm">
            {batches.map(({ b, email }) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span>
                  {email} · {b.requestedCount} jobs · started {formatDate(b.createdAt)}
                </span>
                <span className="flex items-center gap-3">
                  <Badge tone="info">{b.status}</Badge>
                  <ActionButton run={adminStopBatch.bind(null, b.id)} confirm="Stop this batch?" success="Batch stopped" className={buttonVariants({ size: "sm", variant: "secondary" })}>
                    Stop
                  </ActionButton>
                </span>
              </li>
            ))}
            {batches.length === 0 ? <li className="px-5 py-4 text-ink-soft">Nothing running.</li> : null}
          </ul>
        </Panel>
        <Panel>
          <PanelHeader title="Failed applications" description="Retry after fixing the cause (for example a portal config or an AI outage)." />
          <ul className="divide-y divide-line text-sm">
            {failed.map(({ a, j, email }) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0">
                  <span className="block truncate">
                    {j.title} · {j.company} · {email}
                  </span>
                  <span className="block truncate text-xs text-bad">{a.lastError}</span>
                </span>
                <span className="flex items-center gap-3">
                  <StatusBadge status={a.status} />
                  <ActionButton run={adminRetry.bind(null, a.id)} success="Retry queued" className={buttonVariants({ size: "sm" })}>
                    Retry
                  </ActionButton>
                </span>
              </li>
            ))}
            {failed.length === 0 ? <li className="px-5 py-4 text-ink-soft">No failures.</li> : null}
          </ul>
        </Panel>
        <Panel>
          <PanelHeader title="Integration errors" />
          <ul className="divide-y divide-line text-sm">
            {broken.map((p) => (
              <li key={p.id} className="px-5 py-3">
                <p className="font-medium">{p.name}</p>
                <p className="text-xs text-bad">{p.lastError}</p>
              </li>
            ))}
            {broken.length === 0 ? <li className="px-5 py-4 text-ink-soft">All portals syncing normally.</li> : null}
          </ul>
        </Panel>
      </div>
    </>
  );
}
