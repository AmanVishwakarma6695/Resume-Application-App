"use client";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { savePreferences } from "@/server/profile";

type Initial = {
  titles: string;
  industries: string;
  locations: string;
  companies: string;
  minSalary: string;
  experienceLevel: string;
  workModes: string[];
  portalIds: string[];
};

export function PreferencesForm({ initial, portals }: { initial: Initial; portals: { id: string; name: string }[] }) {
  return (
    <ActionForm action={savePreferences} success="Preferences saved">
      {(pending) => (
        <Panel className="grid gap-5 p-5 sm:grid-cols-2">
          <Field label="Preferred job titles" htmlFor="titles" hint="e.g. QA Automation Engineer, SDET" className="sm:col-span-2">
            <Textarea id="titles" name="titles" rows={2} defaultValue={initial.titles} />
          </Field>
          <Field label="Preferred locations" htmlFor="locations" hint="Cities, or 'Remote'">
            <Input id="locations" name="locations" defaultValue={initial.locations} />
          </Field>
          <Field label="Preferred industries" htmlFor="industries">
            <Input id="industries" name="industries" defaultValue={initial.industries} />
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Work mode</legend>
            <div className="flex flex-wrap gap-4">
              {(
                [
                  ["REMOTE", "Remote"],
                  ["HYBRID", "Hybrid"],
                  ["ONSITE", "On-site"],
                ] as const
              ).map(([v, l]) => (
                <label key={v} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="workModes" value={v} defaultChecked={initial.workModes.includes(v)} className="size-4 accent-brand" />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Experience level" htmlFor="experienceLevel">
            <Select id="experienceLevel" name="experienceLevel" defaultValue={initial.experienceLevel}>
              <option value="">Any</option>
              <option value="ENTRY">Entry (0–2 years)</option>
              <option value="MID">Mid (2–5 years)</option>
              <option value="SENIOR">Senior (5–10 years)</option>
              <option value="LEAD">Lead (10+ years)</option>
            </Select>
          </Field>
          <Field label="Minimum salary per year" htmlFor="minSalary" hint="Jobs that state a lower maximum are skipped.">
            <Input id="minSalary" name="minSalary" type="number" min={0} defaultValue={initial.minSalary} />
          </Field>
          <Field label="Preferred companies (optional)" htmlFor="companies" hint="Ranked slightly higher when they match.">
            <Input id="companies" name="companies" defaultValue={initial.companies} />
          </Field>
          {portals.length ? (
            <fieldset className="sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium">Job sources</legend>
              <p className="mb-2 text-xs text-ink-faint">Leave all unticked to search every source.</p>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {portals.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="portalIds" value={p.id} defaultChecked={initial.portalIds.includes(p.id)} className="size-4 accent-brand" />
                    {p.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save preferences"}
            </Button>
          </div>
        </Panel>
      )}
    </ActionForm>
  );
}
