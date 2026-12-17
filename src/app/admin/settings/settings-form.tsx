"use client";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Panel, PanelHeader } from "@/components/ui/panel";
import type { Settings } from "@/lib/settings";
import { saveSettings } from "@/server/admin";

export function SettingsForm({ initial: s }: { initial: Settings }) {
  const num = (name: keyof Settings, label: string, hint: string, min: number, max: number, step = 1) => (
    <Field label={label} htmlFor={name} hint={hint}>
      <Input id={name} name={name} type="number" min={min} max={max} step={step} defaultValue={String(s[name])} required />
    </Field>
  );
  const toggle = (name: keyof Settings, label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={Boolean(s[name])} className="size-4 accent-brand" />
      {label}
    </label>
  );
  return (
    <ActionForm action={saveSettings} success="Settings saved" className="space-y-6">
      {(pending) => (
        <>
          <Panel>
            <PanelHeader title="Matching and limits" />
            <div className="grid gap-4 p-5 sm:grid-cols-3">
              {num("matchThreshold", "Match threshold (%)", "Jobs below this are never shortlisted.", 0, 100)}
              {num("maxApplicationsPerBatch", "Max applications per batch", "Upper limit a user can pick.", 1, 50)}
              {num("dailyApplicationLimit", "Daily applications per user", "Protects users and employers from spam.", 1, 200)}
              {num("aiScoredJobsPerRun", "Jobs scored by AI per batch", "Higher = better coverage, more AI cost.", 5, 200)}
              {num("companyCooldownDays", "Same-company cool-down (days)", "Skip companies applied to recently.", 0, 365)}
              {num("maxResumeSizeMb", "Max resume size (MB)", "PDF and DOCX only.", 1, 10, 0.5)}
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="AI models" description="Claude model IDs. The fast model scores jobs; the primary model parses and tailors." />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Primary model" htmlFor="aiModelPrimary">
                <Input id="aiModelPrimary" name="aiModelPrimary" defaultValue={s.aiModelPrimary} required />
              </Field>
              <Field label="Fast model" htmlFor="aiModelFast" hint="claude-haiku-5-5 is much cheaper for bulk scoring.">
                <Input id="aiModelFast" name="aiModelFast" defaultValue={s.aiModelFast} required />
              </Field>
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="Switches" />
            <div className="flex flex-wrap gap-6 p-5">
              {toggle("automationEnabled", "Allow new applications (global kill switch)")}
              {toggle("emailNotifications", "Send email notifications")}
              {toggle("signupsEnabled", "Allow new sign-ups")}
            </div>
          </Panel>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save settings"}
            </Button>
          </div>
        </>
      )}
    </ActionForm>
  );
}
