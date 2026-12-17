import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { buttonVariants } from "@/components/ui/button";
import { Empty, PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/badge";
import { db } from "@/db";
import { jobMatch } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/utils";
import { getProfileBundle, getRecentActivity, getUserStats } from "@/server/queries";

export const metadata = { title: "Overview" };

function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="px-5 py-4">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
      {note ? <p className="mt-0.5 text-xs text-ink-faint">{note}</p> : null}
    </div>
  );
}

export default async function Overview() {
  const u = await requireUser();
  const [bundle, stats, activity, [matches]] = await Promise.all([
    getProfileBundle(u.id),
    getUserStats(u.id),
    getRecentActivity(u.id),
    db.select({ n: count() }).from(jobMatch).where(eq(jobMatch.userId, u.id)),
  ]);
  const primary = bundle.resumes.find((r) => r.isPrimary) ?? bundle.resumes[0];
  const ready = bundle.completion.percent >= 60 && primary?.confirmedAt;

  return (
    <>
      <PageTitle
        title={`Hello, ${u.name.split(" ")[0]}`}
        description="Your job search at a glance."
        action={
          <Link href="/dashboard/apply" className={buttonVariants({ size: "lg" })}>
            Apply for jobs
          </Link>
        }
      />

      {stats.actionRequired > 0 ? (
        <Link
          href="/dashboard/applications?status=ACTION_REQUIRED"
          className="mb-6 flex items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-marigold/40 bg-marigold-tint px-5 py-4"
        >
          <span>
            <span className="font-semibold">{stats.actionRequired} applications need your final click.</span>{" "}
            <span className="text-sm text-ink-soft">Everything is prepared; it takes about a minute each.</span>
          </span>
          <span className="text-sm font-medium text-[#8a5a00]">Open</span>
        </Link>
      ) : null}

      <Panel className="mb-6 grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
        <Stat label="Submitted" value={stats.submitted} note={stats.successRate != null ? `${stats.successRate}% success rate` : undefined} />
        <Stat label="Waiting on you" value={stats.pending} />
        <Stat label="Failed" value={stats.failed} />
        <Stat label="Job matches" value={matches?.n ?? 0} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Panel>
          <PanelHeader title="Recent activity" action={<Link href="/dashboard/applications" className="text-sm text-brand hover:underline">All applications</Link>} />
          {activity.length === 0 ? (
            <Empty title="No activity yet" body="When you apply for jobs, every step shows up here." />
          ) : (
            <ul className="divide-y divide-line">
              {activity.map((a) => (
                <li key={a.id}>
                  <Link href={`/dashboard/applications/${a.applicationId}`} className="flex items-center gap-4 px-5 py-3 hover:bg-paper">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {a.title} · {a.company}
                      </span>
                      <span className="block truncate text-xs text-ink-faint">{a.message}</span>
                    </span>
                    <StatusBadge status={a.to} />
                    <span className="hidden w-24 text-right text-xs text-ink-faint sm:block">{formatDate(a.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel className="p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Profile</h2>
              <span className="text-2xl font-semibold tabular-nums">{bundle.completion.percent}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-brand" style={{ width: `${bundle.completion.percent}%` }} />
            </div>
            {bundle.completion.missing.length ? (
              <ul className="mt-4 space-y-1.5 text-sm text-ink-soft">
                {bundle.completion.missing.slice(0, 4).map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink-soft">Complete. Good matches depend on this.</p>
            )}
            <Link href="/dashboard/profile" className={buttonVariants({ variant: "secondary", size: "sm", className: "mt-4" })}>
              Update profile
            </Link>
          </Panel>

          <Panel className="p-5">
            <h2 className="font-semibold">Resume</h2>
            {primary ? (
              <p className="mt-2 text-sm text-ink-soft">
                <span className="font-medium text-ink">{primary.fileName}</span>
                <br />
                {primary.parseStatus === "DONE"
                  ? primary.confirmedAt
                    ? `Confirmed · quality score ${primary.score ?? "—"}/100`
                    : "Processed. Review the extracted details."
                  : primary.parseStatus === "FAILED"
                    ? "We couldn't read this file."
                    : "Processing…"}
              </p>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">Not uploaded yet.</p>
            )}
            <Link
              href={primary ? `/dashboard/resumes/${primary.id}` : "/dashboard/resumes"}
              className={buttonVariants({ variant: "secondary", size: "sm", className: "mt-4" })}
            >
              {primary ? "Review resume" : "Upload resume"}
            </Link>
          </Panel>
          {!ready ? (
            <p className="text-xs text-ink-faint">Complete at least 60% of your profile and confirm a resume to get accurate matches.</p>
          ) : null}
        </div>
      </div>
    </>
  );
}
