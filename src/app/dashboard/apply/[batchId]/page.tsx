import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { StatusBadge, MatchScore } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Empty, PageTitle, Panel } from "@/components/ui/panel";
import { db } from "@/db";
import { application, applicationBatch, job, jobMatch, portal } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { stopBatch } from "@/server/apply";
import { ApprovalTable } from "./approval-table";

export const metadata = { title: "Application batch" };

export default async function BatchPage({ params }: PageProps<"/dashboard/apply/[batchId]">) {
  const { batchId } = await params;
  const u = await requireUser();
  const [batch] = await db.select().from(applicationBatch).where(and(eq(applicationBatch.id, batchId), eq(applicationBatch.userId, u.id)));
  if (!batch) notFound();

  const rows = await db
    .select({ a: application, j: job, p: portal, m: jobMatch })
    .from(application)
    .innerJoin(job, eq(job.id, application.jobId))
    .innerJoin(portal, eq(portal.id, job.portalId))
    .leftJoin(jobMatch, and(eq(jobMatch.jobId, application.jobId), eq(jobMatch.userId, u.id)))
    .where(eq(application.batchId, batchId))
    .orderBy(desc(application.matchScore));

  const active = batch.status === "DISCOVERING" || batch.status === "RUNNING";
  const stoppable = ["DISCOVERING", "AWAITING_APPROVAL", "RUNNING"].includes(batch.status);

  return (
    <>
      {active ? <AutoRefresh seconds={5} /> : null}
      <PageTitle
        title={
          batch.status === "DISCOVERING"
            ? "Finding and scoring jobs…"
            : batch.status === "AWAITING_APPROVAL"
              ? "Confirm & apply"
              : batch.status === "RUNNING"
                ? "Preparing your applications"
                : batch.status === "FAILED"
                  ? "This batch couldn't finish"
                  : "Batch summary"
        }
        description={
          batch.status === "DISCOVERING"
            ? "We're searching your job sources and scoring each job against your resume. This page updates by itself."
            : batch.status === "AWAITING_APPROVAL"
              ? "Untick anything you don't want. Nothing is prepared or sent until you confirm."
              : batch.status === "FAILED"
                ? (batch.error ?? "Something went wrong.")
                : "Each application runs on its own, with its own retries and log."
        }
        action={
          stoppable ? (
            <ActionButton
              run={stopBatch.bind(null, batch.id)}
              confirm="Stop this batch? Applications not yet prepared will be withdrawn."
              success="Batch stopped"
              className={buttonVariants({ variant: "secondary" })}
            >
              Stop batch
            </ActionButton>
          ) : null
        }
      />

      {batch.status === "DISCOVERING" ? (
        <Panel className="p-10 text-center">
          <div className="mx-auto mb-4 size-8 animate-spin rounded-full border-2 border-line border-t-brand" aria-hidden />
          <p className="text-sm text-ink-soft">Usually 1–3 minutes. We&apos;ll also notify you when the shortlist is ready.</p>
        </Panel>
      ) : batch.status === "AWAITING_APPROVAL" ? (
        rows.length === 0 ? (
          <Panel>
            <Empty
              title="No strong matches this time"
              body="Add more job titles or locations in your preferences, then start a new batch."
              action={
                <Link href="/dashboard/preferences" className={buttonVariants({ variant: "secondary" })}>
                  Edit preferences
                </Link>
              }
            />
          </Panel>
        ) : (
          <ApprovalTable
            batchId={batch.id}
            rows={rows.map(({ a, j, p, m }) => ({
              id: a.id,
              company: j.company,
              title: j.title,
              location: j.location,
              remote: j.remote,
              portal: p.name,
              tier: a.tier,
              score: a.matchScore ?? 0,
              reason: m?.reason ?? null,
              selected: a.selected,
              applyUrl: j.applyUrl,
            }))}
          />
        )
      ) : (
        <Panel>
          {rows.length === 0 ? (
            <Empty title="Nothing here" body="This batch has no applications." />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map(({ a, j }) => (
                <li key={a.id}>
                  <Link href={`/dashboard/applications/${a.id}`} className="grid items-center gap-3 px-5 py-3 hover:bg-paper sm:grid-cols-[1fr_auto_auto]">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{j.title}</span>
                      <span className="block truncate text-sm text-ink-soft">{j.company}</span>
                    </span>
                    <MatchScore score={a.matchScore ?? 0} />
                    <StatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </>
  );
}
