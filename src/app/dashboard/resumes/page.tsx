import Link from "next/link";
import { ActionButton } from "@/components/action-form";
import { Badge } from "@/components/ui/badge";
import { Empty, PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { requireUser } from "@/lib/session";
import { formatDate } from "@/lib/utils";
import { deleteResume, setPrimaryResume } from "@/server/resumes";
import { getProfileBundle } from "@/server/queries";
import { UploadResume } from "./upload";

export const metadata = { title: "Resumes" };

const statusTone = { PENDING: "neutral", PROCESSING: "info", DONE: "good", FAILED: "bad" } as const;
const statusText = { PENDING: "Queued", PROCESSING: "Reading…", DONE: "Processed", FAILED: "Couldn't read" } as const;

export default async function ResumesPage() {
  const u = await requireUser();
  const { resumes } = await getProfileBundle(u.id);
  return (
    <>
      <PageTitle title="Resumes" description="Keep different versions for different roles. Your original files are never changed." />
      <UploadResume />
      <Panel className="mt-6">
        <PanelHeader title="Your resumes" description="The primary resume is used by default when you apply." />
        {resumes.length === 0 ? (
          <Empty title="No resumes yet" body="Upload a PDF or DOCX above. We'll extract your skills and experience for you to review." />
        ) : (
          <ul className="divide-y divide-line">
            {resumes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/resumes/${r.id}`} className="font-medium hover:underline">
                    {r.fileName}
                  </Link>
                  <p className="text-xs text-ink-faint">
                    Uploaded {formatDate(r.createdAt)}
                    {r.score != null ? ` · quality ${r.score}/100` : ""}
                  </p>
                </div>
                {r.isPrimary ? <Badge tone="info">Primary</Badge> : null}
                <Badge tone={statusTone[r.parseStatus]}>{statusText[r.parseStatus]}</Badge>
                {r.parseStatus === "DONE" && !r.confirmedAt ? <Badge tone="warn">Needs review</Badge> : null}
                <div className="flex gap-3 text-sm">
                  <a href={`/api/resumes/${r.id}/file`} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                    Preview
                  </a>
                  {!r.isPrimary ? (
                    <ActionButton run={setPrimaryResume.bind(null, r.id)} success="Primary resume updated" className="text-brand hover:underline">
                      Make primary
                    </ActionButton>
                  ) : null}
                  <ActionButton
                    run={deleteResume.bind(null, r.id)}
                    confirm={`Delete ${r.fileName}? This can't be undone.`}
                    success="Resume deleted"
                    className="text-bad hover:underline"
                  >
                    Delete
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
