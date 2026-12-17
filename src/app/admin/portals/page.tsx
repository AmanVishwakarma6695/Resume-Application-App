import { count, desc, eq } from "drizzle-orm";
import { ActionButton } from "@/components/action-form";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { db } from "@/db";
import { job, portal } from "@/db/schema";
import { connectors } from "@/lib/jobs/registry";
import { formatDate } from "@/lib/utils";
import { deletePortal, syncPortalNow, togglePortal } from "@/server/admin";
import { PortalForm } from "./portal-form";

export const metadata = { title: "Job portals" };

const tierLabel = { API: "API", BROWSER: "Browser automation", ASSISTED: "Assisted" } as const;

export default async function PortalsPage() {
  const rows = await db
    .select({ p: portal, jobs: count(job.id) })
    .from(portal)
    .leftJoin(job, eq(job.portalId, portal.id))
    .groupBy(portal.id)
    .orderBy(desc(portal.enabled), portal.name);
  const help = Object.fromEntries(Object.entries(connectors).map(([k, c]) => [k, { help: c.configHelp, canApply: Boolean(c.apply) }]));

  return (
    <>
      <PageTitle title="Job portals" description="Each portal is a plug-in. Add a company's career board by its slug; no code changes needed." />
      <Panel className="mb-6">
        <PanelHeader title="Add a portal" />
        <PortalForm help={help} />
      </Panel>
      <Panel className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-line text-left text-ink-soft">
            <tr>
              <th className="px-5 py-3 font-medium">Portal</th>
              <th className="px-2 py-3 font-medium">Integration</th>
              <th className="px-2 py-3 font-medium">Jobs</th>
              <th className="px-2 py-3 font-medium">Last sync</th>
              <th className="px-2 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(({ p, jobs }) => (
              <tr key={p.id} className="align-top">
                <td className="px-5 py-3">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-ink-faint">
                    {p.type} · <code>{JSON.stringify(p.config)}</code>
                  </p>
                  {p.lastError ? <p className="mt-1 max-w-sm text-xs text-bad">Last error: {p.lastError} ({p.errorCount} total)</p> : null}
                </td>
                <td className="px-2 py-3">{tierLabel[p.tier]}</td>
                <td className="px-2 py-3 tabular-nums">{jobs}</td>
                <td className="px-2 py-3 text-ink-soft">{formatDate(p.lastSyncAt)}</td>
                <td className="px-2 py-3">{p.enabled ? <Badge tone="good">Active</Badge> : <Badge>Inactive</Badge>}</td>
                <td className="px-5 py-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    <ActionButton run={syncPortalNow.bind(null, p.id)} success="Sync finished" className={buttonVariants({ size: "sm", variant: "secondary" })}>
                      Sync now
                    </ActionButton>
                    <ActionButton run={togglePortal.bind(null, p.id, !p.enabled)} success={p.enabled ? "Disabled" : "Enabled"} className={buttonVariants({ size: "sm", variant: "ghost" })}>
                      {p.enabled ? "Disable" : "Enable"}
                    </ActionButton>
                    <ActionButton run={deletePortal.bind(null, p.id)} confirm={`Delete ${p.name}?`} success="Deleted" className={buttonVariants({ size: "sm", variant: "ghost", className: "text-bad" })}>
                      Delete
                    </ActionButton>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-ink-soft">
                  No portals yet. Add one above, or run the seed script for examples.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
