import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { buttonVariants } from "@/components/ui/button";
import { PageTitle, Panel } from "@/components/ui/panel";
import { db } from "@/db";
import { resume } from "@/db/schema";
import type { ParsedResume, ResumeScore } from "@/lib/ai/schemas";
import { requireUser } from "@/lib/session";
import { reparseResume } from "@/server/resumes";
import { ResumeEditor } from "./editor";

export const metadata = { title: "Review resume" };

export default async function ResumeDetail({ params }: PageProps<"/dashboard/resumes/[id]">) {
  const { id } = await params;
  const u = await requireUser();
  const [r] = await db.select().from(resume).where(and(eq(resume.id, id), eq(resume.userId, u.id)));
  if (!r) notFound();
  const score = r.scoreNotes as ResumeScore | null;

  return (
    <>
      <PageTitle
        title={r.fileName}
        description={r.confirmedAt ? "Confirmed. These details are used for matching and tailoring." : "Check what we extracted and correct anything that's wrong."}
        action={
          <a href={`/api/resumes/${r.id}/file`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "secondary" })}>
            Open original
          </a>
        }
      />
      {r.parseStatus === "PENDING" || r.parseStatus === "PROCESSING" ? (
        <Panel className="p-8 text-center">
          <AutoRefresh seconds={4} />
          <p className="font-medium">Reading your resume…</p>
          <p className="mt-1 text-sm text-ink-soft">This page updates by itself. It usually takes under a minute.</p>
        </Panel>
      ) : r.parseStatus === "FAILED" ? (
        <Panel className="p-8 text-center">
          <p className="font-medium">We couldn&apos;t read this file</p>
          <p className="mt-1 text-sm text-ink-soft">{r.parseError ?? "Try again, or upload a text-based PDF instead of a scanned image."}</p>
          <ActionButton run={reparseResume.bind(null, r.id)} success="Trying again" className={buttonVariants({ className: "mt-4" })}>
            Try again
          </ActionButton>
        </Panel>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
          <ResumeEditor id={r.id} initial={r.parsed as ParsedResume} confirmed={Boolean(r.confirmedAt)} />
          {score ? (
            <Panel className="h-fit p-5">
              <p className="text-sm text-ink-soft">Resume quality</p>
              <p className="text-3xl font-semibold tabular-nums">{score.score}/100</p>
              {score.strengths.length ? (
                <>
                  <h3 className="mt-4 text-sm font-semibold">Strengths</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-ink-soft">
                    {score.strengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </>
              ) : null}
              {score.suggestions.length ? (
                <>
                  <h3 className="mt-4 text-sm font-semibold">Improve</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-ink-soft">
                    {[...score.missing, ...score.suggestions].slice(0, 6).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </>
              ) : null}
            </Panel>
          ) : null}
        </div>
      )}
    </>
  );
}
