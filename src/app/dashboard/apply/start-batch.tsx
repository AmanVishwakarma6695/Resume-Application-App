"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { startBatch } from "@/server/apply";

export function StartBatch({
  resumes,
  max,
  verified,
  completion,
  threshold,
}: {
  resumes: { id: string; name: string; primary: boolean }[];
  max: number;
  verified: boolean;
  completion: number;
  threshold: number;
}) {
  const presets = [5, 10, 20].filter((n) => n <= max);
  const [count, setCount] = useState(Math.min(10, max));
  const [custom, setCustom] = useState(false);
  const [resumeId, setResumeId] = useState(resumes.find((r) => r.primary)?.id ?? resumes[0]?.id ?? "");
  const [pending, start] = useTransition();
  const router = useRouter();

  if (!resumes.length) {
    return (
      <Panel className="p-6">
        <p className="font-medium">Confirm a resume first</p>
        <p className="mt-1 text-sm text-ink-soft">Upload your resume and confirm the extracted details. We use them to find and score jobs.</p>
        <Link href="/dashboard/resumes" className="mt-4 inline-block text-sm font-medium text-brand hover:underline">
          Go to resumes
        </Link>
      </Panel>
    );
  }

  return (
    <Panel className="p-6">
      <div className="grid gap-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <div>
          <p className="mb-1.5 text-sm font-medium">How many jobs?</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Number of jobs">
            {presets.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={!custom && count === n}
                onClick={() => {
                  setCustom(false);
                  setCount(n);
                }}
                className={cn(
                  "h-10 min-w-14 rounded-[var(--radius-sm)] border px-3 text-sm font-medium tabular-nums",
                  !custom && count === n ? "border-brand bg-brand-tint text-brand-strong" : "border-line hover:bg-paper",
                )}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={custom}
              onClick={() => setCustom(true)}
              className={cn("h-10 rounded-[var(--radius-sm)] border px-3 text-sm", custom ? "border-brand bg-brand-tint text-brand-strong" : "border-line hover:bg-paper")}
            >
              Custom
            </button>
            {custom ? (
              <Input aria-label="Custom number" type="number" min={1} max={max} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-20" />
            ) : null}
          </div>
        </div>
        <Field label="Resume" htmlFor="resume">
          <Select id="resume" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.primary ? " (primary)" : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          size="lg"
          disabled={pending || !verified || count < 1 || count > max}
          onClick={() =>
            start(async () => {
              const r = await startBatch({ count, resumeId });
              if (r.ok) router.push(`/dashboard/apply/${r.data!.batchId}`);
              else toast.error(r.error);
            })
          }
        >
          {pending ? "Starting…" : "Find matching jobs"}
        </Button>
      </div>
      <p className="mt-4 text-xs text-ink-faint">
        Only jobs scoring {threshold}% or more are shortlisted. {completion < 60 ? "Your profile is under 60% complete, so matches may be weaker." : ""}
        {!verified ? " Verify your email to continue." : ""}
      </p>
    </Panel>
  );
}
