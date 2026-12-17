import { desc, eq } from "drizzle-orm";
import { MatchScore } from "@/components/ui/badge";
import { Empty, PageTitle, Panel } from "@/components/ui/panel";
import { db } from "@/db";
import { job, jobMatch } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Job matches" };

export default async function MatchesPage() {
  const u = await requireUser();
  const rows = await db
    .select({ m: jobMatch, j: job })
    .from(jobMatch)
    .innerJoin(job, eq(job.id, jobMatch.jobId))
    .where(eq(jobMatch.userId, u.id))
    .orderBy(desc(jobMatch.score), desc(jobMatch.updatedAt))
    .limit(100);

  return (
    <>
      <PageTitle title="Job matches" description="Every job we've scored for you, best fit first." />
      <Panel>
        {rows.length === 0 ? (
          <Empty title="No matches yet" body="Start an application batch and we'll search and score jobs for you." />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map(({ m, j }) => {
              const b = (m.breakdown ?? {}) as { matchedSkills?: string[]; missingSkills?: string[] };
              return (
                <li key={m.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto]">
                  <div className="min-w-0">
                    <a href={j.applyUrl} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                      {j.title}
                    </a>
                    <p className="text-sm text-ink-soft">
                      {j.company} · {j.location ?? "Location not stated"}
                      {j.remote ? " · Remote" : ""} · posted {formatDate(j.postedAt)}
                    </p>
                    {m.reason ? <p className="mt-1 text-sm">{m.reason}</p> : null}
                    <p className="mt-1 text-xs text-ink-faint">
                      {b.matchedSkills?.length ? `You have: ${b.matchedSkills.slice(0, 6).join(", ")}` : null}
                      {b.missingSkills?.length ? `${b.matchedSkills?.length ? " · " : ""}Missing: ${b.missingSkills.slice(0, 4).join(", ")}` : null}
                    </p>
                  </div>
                  <MatchScore score={m.score} />
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
