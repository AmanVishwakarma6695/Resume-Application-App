import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-form";
import { MatchScore, StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { db } from "@/db";
import { application, applicationEvent, job, portal, resume } from "@/db/schema";
import type { Tailored } from "@/lib/ai/schemas";
import { STATUS_LABEL, TRANSITIONS, USER_SETTABLE } from "@/lib/applications/status";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/utils";
import { retryApplication, updateApplicationStatus } from "@/server/apply";
import { CopyBlock, ConfirmSubmitted } from "./client";

export const metadata = { title: "Application" };

export default async function ApplicationDetail({ params }: PageProps<"/dashboard/applications/[id]">) {
  const { id } = await params;
  const u = await requireUser();
  const [row] = await db
    .select({ a: application, j: job, p: portal, r: resume })
    .from(application)
    .innerJoin(job, eq(job.id, application.jobId))
    .innerJoin(portal, eq(portal.id, job.portalId))
    .leftJoin(resume, eq(resume.id, application.resumeId))
    .where(and(eq(application.id, id), eq(application.userId, u.id)));
  if (!row) notFound();
  const { a, j, p, r } = row;
  const events = await db.select().from(applicationEvent).where(eq(applicationEvent.applicationId, id)).orderBy(asc(applicationEvent.createdAt));
  const tailored = a.tailoredResume as Tailored | null;
  const nextManual = TRANSITIONS[a.status].filter((s) => USER_SETTABLE.includes(s));
  const proof = a.proof as Record<string, unknown> | null;

  return (
    <>
      <PageTitle
        title={j.title}
        description={`${j.company} · ${j.location ?? "Location not stated"}${j.remote ? " · Remote" : ""} · via ${p.name}`}
        action={<StatusBadge status={a.status} />}
      />

      {a.status === "ACTION_REQUIRED" ? (
        <Panel className="mb-6 border-marigold/50 bg-marigold-tint/60 p-5">
          <h2 className="font-semibold">Your move: submit on the employer&apos;s site</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li>Download your tailored resume and copy the cover letter below.</li>
            <li>Open the application page, fill the form, and submit it there.</li>
            <li>Come back and confirm. We only count it as submitted after you do.</li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={`/api/applications/${a.id}/resume`} className={buttonVariants({ variant: "secondary" })}>
              Download tailored resume
            </a>
            <a href={j.applyUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "action" })}>
              Open application page
            </a>
          </div>
          <ConfirmSubmitted applicationId={a.id} />
        </Panel>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {a.coverLetter ? (
            <Panel>
              <PanelHeader title="Cover letter" description="Written only from facts in your confirmed resume." />
              <CopyBlock text={a.coverLetter} />
            </Panel>
          ) : null}
          {tailored?.screeningAnswers?.length ? (
            <Panel>
              <PanelHeader title="Answers for common questions" />
              <dl className="divide-y divide-line">
                {tailored.screeningAnswers.map((q) => (
                  <div key={q.question} className="px-5 py-3">
                    <dt className="text-sm font-medium">{q.question}</dt>
                    <dd className="mt-0.5 text-sm text-ink-soft">{q.answer}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          ) : null}
          <Panel>
            <PanelHeader title="Job description" />
            <div className="max-h-[480px] overflow-y-auto whitespace-pre-line px-5 py-4 text-sm leading-relaxed text-ink-soft">{j.description || "Not provided."}</div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel className="space-y-3 p-5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-ink-soft">Match</span>
              <MatchScore score={a.matchScore ?? 0} />
            </div>
            <div className="flex justify-between">
              <span className="text-ink-soft">Resume used</span>
              <span className="max-w-40 truncate">{r?.fileName ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-soft">Submitted</span>
              <span>{formatDate(a.submittedAt)}</span>
            </div>
            {proof ? (
              <div className="flex justify-between">
                <span className="text-ink-soft">Proof</span>
                <span>{proof.method === "user_confirmed" ? "Confirmed by you" : "Portal confirmation"}</span>
              </div>
            ) : null}
            {a.lastError ? <p className="rounded-md bg-bad-tint p-2 text-bad">{a.lastError}</p> : null}
            <div className="flex flex-wrap gap-2 pt-2">
              {a.status === "FAILED" ? (
                <ActionButton run={retryApplication.bind(null, a.id)} success="Retrying" className={buttonVariants({ size: "sm" })}>
                  Retry
                </ActionButton>
              ) : null}
              {nextManual.map((s) => (
                <ActionButton
                  key={s}
                  run={updateApplicationStatus.bind(null, a.id, s)}
                  success={`Marked as ${STATUS_LABEL[s].toLowerCase()}`}
                  confirm={s === "WITHDRAWN" ? "Withdraw this application?" : undefined}
                  className={buttonVariants({ size: "sm", variant: "secondary" })}
                >
                  {STATUS_LABEL[s]}
                </ActionButton>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Timeline" />
            <ol className="space-y-4 px-5 py-4">
              {events.map((e) => (
                <li key={e.id} className="relative border-l-2 border-line pl-4">
                  <p className="text-sm font-medium">{STATUS_LABEL[e.toStatus]}</p>
                  {e.message ? <p className="text-xs text-ink-soft">{e.message}</p> : null}
                  <p className="text-xs text-ink-faint">
                    {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(e.createdAt)} ·{" "}
                    {e.actor === "USER" ? "you" : e.actor === "ADMIN" ? "admin" : "system"}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
