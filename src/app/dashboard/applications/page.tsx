import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { StatusBadge } from "@/components/ui/badge";
import { Empty, PageTitle, Panel } from "@/components/ui/panel";
import { db } from "@/db";
import { application, applicationStatusEnum, job, portal, resume, type ApplicationStatus } from "@/db/schema";
import { STATUS_LABEL } from "@/lib/applications/status";
import { requireUser } from "@/lib/session";
import { cn, formatDate } from "@/lib/utils";
import { getApplicationsByDimension, getUserStats } from "@/server/queries";

export const metadata = { title: "Applications" };

export default async function ApplicationsPage({ searchParams }: PageProps<"/dashboard/applications">) {
  const u = await requireUser();
  const sp = await searchParams;
  const filter = applicationStatusEnum.enumValues.includes(sp.status as ApplicationStatus) ? (sp.status as ApplicationStatus) : undefined;

  const [rows, stats, dims] = await Promise.all([
    db
      .select({ a: application, j: job, p: portal, r: resume })
      .from(application)
      .innerJoin(job, eq(job.id, application.jobId))
      .innerJoin(portal, eq(portal.id, job.portalId))
      .leftJoin(resume, eq(resume.id, application.resumeId))
      .where(and(eq(application.userId, u.id), filter ? eq(application.status, filter) : undefined))
      .orderBy(desc(application.updatedAt))
      .limit(200),
    getUserStats(u.id),
    getApplicationsByDimension(u.id),
  ]);

  const chips: (ApplicationStatus | undefined)[] = [undefined, "ACTION_REQUIRED", "SUBMITTED", "IN_PROGRESS", "FAILED", "INTERVIEW", "REJECTED"];

  return (
    <>
      <PageTitle title="Applications" description="Every job you've applied to, when, with which resume, and what happened." />

      <div className="mb-4 grid gap-4 md:grid-cols-[1fr_280px]">
        <Panel className="grid grid-cols-3 divide-x divide-line">
          <div className="px-5 py-4">
            <p className="text-sm text-ink-soft">Submitted</p>
            <p className="text-2xl font-semibold tabular-nums">{stats.submitted}</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-sm text-ink-soft">Success rate</p>
            <p className="text-2xl font-semibold tabular-nums">{stats.successRate != null ? `${stats.successRate}%` : "—"}</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-sm text-ink-soft">Interviews</p>
            <p className="text-2xl font-semibold tabular-nums">{stats.interviews}</p>
          </div>
        </Panel>
        <Panel className="px-5 py-4">
          <p className="text-sm text-ink-soft">Submitted by source</p>
          {dims.byPortal.length ? (
            <ul className="mt-2 space-y-1 text-sm">
              {dims.byPortal.slice(0, 4).map((p) => (
                <li key={p.name} className="flex justify-between">
                  <span className="truncate">{p.name}</span>
                  <span className="tabular-nums">{p.n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-faint">Nothing yet.</p>
          )}
        </Panel>
      </div>

      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {chips.map((s) => (
          <Link
            key={s ?? "all"}
            href={s ? `/dashboard/applications?status=${s}` : "/dashboard/applications"}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              filter === s ? "border-brand bg-brand-tint text-brand-strong" : "border-line bg-surface text-ink-soft hover:text-ink",
            )}
          >
            {s ? STATUS_LABEL[s] : "All"}
            {s && stats.byStatus[s] ? <span className="ml-1 tabular-nums">{stats.byStatus[s]}</span> : null}
          </Link>
        ))}
      </nav>

      <Panel className="overflow-x-auto">
        {rows.length === 0 ? (
          <Empty title="No applications here" body={filter ? "Try another filter." : "Start a batch from Apply for jobs."} />
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line text-left text-ink-soft">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Company</th>
                <th scope="col" className="px-2 py-3 font-medium">Position</th>
                <th scope="col" className="px-2 py-3 font-medium">Source</th>
                <th scope="col" className="px-2 py-3 font-medium">Resume</th>
                <th scope="col" className="px-2 py-3 font-medium">Applied</th>
                <th scope="col" className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ a, j, p, r }) => (
                <tr key={a.id} className="hover:bg-paper">
                  <td className="px-5 py-3 font-medium">
                    <Link href={`/dashboard/applications/${a.id}`} className="hover:underline">
                      {j.company}
                    </Link>
                  </td>
                  <td className="px-2 py-3">{j.title}</td>
                  <td className="px-2 py-3 text-ink-soft">{p.name}</td>
                  <td className="max-w-40 truncate px-2 py-3 text-ink-soft">{r?.fileName ?? "—"}</td>
                  <td className="px-2 py-3 text-ink-soft">{formatDate(a.submittedAt ?? a.createdAt)}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
