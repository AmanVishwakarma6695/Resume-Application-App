"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MatchScore } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { approveBatch, setSelected } from "@/server/apply";

type Row = {
  id: string;
  company: string;
  title: string;
  location: string | null;
  remote: boolean;
  portal: string;
  tier: "API" | "BROWSER" | "ASSISTED";
  score: number;
  reason: string | null;
  selected: boolean;
  applyUrl: string;
};

const tierText = { API: "Sent automatically", BROWSER: "Final click by you", ASSISTED: "Final click by you" } as const;

export function ApprovalTable({ batchId, rows }: { batchId: string; rows: Row[] }) {
  const [selected, setSel] = useState(() => new Set(rows.filter((r) => r.selected).map((r) => r.id)));
  const [consent, setConsent] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  function toggle(id: string, on: boolean) {
    setSel((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
    void setSelected(id, on).then((r) => {
      if (!r.ok) toast.error(r.error);
    });
  }

  return (
    <>
      <Panel className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <caption className="sr-only">Jobs selected for this batch</caption>
          <thead className="border-b border-line text-left text-ink-soft">
            <tr>
              <th scope="col" className="w-10 px-5 py-3">
                <span className="sr-only">Select</span>
              </th>
              <th scope="col" className="px-2 py-3 font-medium">Company and position</th>
              <th scope="col" className="px-2 py-3 font-medium">Match</th>
              <th scope="col" className="px-5 py-3 font-medium">How it&apos;s sent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className={selected.has(r.id) ? "" : "opacity-55"}>
                <td className="px-5 py-3 align-top">
                  <input
                    type="checkbox"
                    aria-label={`Apply to ${r.title} at ${r.company}`}
                    checked={selected.has(r.id)}
                    onChange={(e) => toggle(r.id, e.target.checked)}
                    className="mt-1 size-4 accent-brand"
                  />
                </td>
                <td className="px-2 py-3">
                  <a href={r.applyUrl} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                    {r.title}
                  </a>
                  <p className="text-ink-soft">
                    {r.company} · {r.location ?? "—"}
                    {r.remote ? " · Remote" : ""}
                  </p>
                  {r.reason ? <p className="mt-0.5 text-xs text-ink-faint">{r.reason}</p> : null}
                </td>
                <td className="px-2 py-3 align-top">
                  <MatchScore score={r.score} />
                </td>
                <td className="px-5 py-3 align-top text-ink-soft">
                  {tierText[r.tier]}
                  <span className="block text-xs text-ink-faint">{r.portal}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel className="mt-4 flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
        <label className="flex max-w-xl items-start gap-2 text-sm">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
          <span>
            I authorise Job Assistant to prepare tailored applications for the {selected.size} selected jobs and to submit them on my behalf where the
            employer&apos;s site allows it.
          </span>
        </label>
        <Button
          size="lg"
          disabled={pending || selected.size === 0 || !consent}
          onClick={() =>
            start(async () => {
              const r = await approveBatch(batchId, consent);
              if (r.ok) {
                toast.success(`Applying to ${selected.size} jobs`);
                router.refresh();
              } else toast.error(r.error);
            })
          }
        >
          {pending ? "Starting…" : `Confirm & apply to ${selected.size} ${selected.size === 1 ? "job" : "jobs"}`}
        </Button>
      </Panel>
    </>
  );
}
