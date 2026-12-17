import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { Empty, PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { db } from "@/db";
import { applicationBatch } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { formatDate } from "@/lib/utils";
import { getProfileBundle } from "@/server/queries";
import { StartBatch } from "./start-batch";

export const metadata = { title: "Apply for jobs" };

const tone = { DISCOVERING: "info", AWAITING_APPROVAL: "warn", RUNNING: "info", PAUSED: "neutral", STOPPED: "neutral", DONE: "good", FAILED: "bad" } as const;
const label = {
  DISCOVERING: "Finding jobs",
  AWAITING_APPROVAL: "Needs your approval",
  RUNNING: "Applying",
  PAUSED: "Paused",
  STOPPED: "Stopped",
  DONE: "Finished",
  FAILED: "Failed",
} as const;

export default async function ApplyPage() {
  const u = await requireUser();
  const [{ resumes, completion }, batches, settings] = await Promise.all([
    getProfileBundle(u.id),
    db.select().from(applicationBatch).where(eq(applicationBatch.userId, u.id)).orderBy(desc(applicationBatch.createdAt)).limit(20),
    getSettings(),
  ]);
  const usable = resumes.filter((r) => r.parseStatus === "DONE" && r.confirmedAt);

  return (
    <>
      <PageTitle title="Apply for jobs" description="We search, score and shortlist. You approve the list before anything is prepared or sent." />
      <StartBatch
        resumes={usable.map((r) => ({ id: r.id, name: r.fileName, primary: r.isPrimary }))}
        max={settings.maxApplicationsPerBatch}
        verified={u.emailVerified}
        completion={completion.percent}
        threshold={settings.matchThreshold}
      />
      <Panel className="mt-6">
        <PanelHeader title="Previous batches" />
        {batches.length === 0 ? (
          <Empty title="No batches yet" body="Your first batch will appear here." />
        ) : (
          <ul className="divide-y divide-line">
            {batches.map((b) => (
              <li key={b.id}>
                <Link href={`/dashboard/apply/${b.id}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-paper">
                  <span className="text-sm">
                    <span className="font-medium">{b.requestedCount} jobs</span>
                    <span className="text-ink-faint"> · started {formatDate(b.createdAt)}</span>
                  </span>
                  <Badge tone={tone[b.status]}>{label[b.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
