"use client";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { saveProfile } from "@/server/profile";

type Initial = {
  [K in
    | "name" | "email" | "phone" | "location" | "linkedinUrl" | "portfolioUrl" | "totalExperienceYears" | "currentTitle"
    | "previousTitle" | "currentCompany" | "currentSalary" | "expectedSalary" | "salaryCurrency" | "noticePeriodDays"]: string;
} & { employmentTypes: string[] };

const TYPES = [
  ["FULL_TIME", "Full-time"],
  ["PART_TIME", "Part-time"],
  ["CONTRACT", "Contract"],
  ["INTERNSHIP", "Internship"],
] as const;

export function ProfileForm({ initial }: { initial: Initial }) {
  return (
    <ActionForm action={saveProfile} success="Profile saved" className="space-y-6">
      {(pending) => (
        <>
          <Panel>
            <PanelHeader title="Personal information" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Full name" htmlFor="name">
                <Input id="name" name="name" defaultValue={initial.name} required />
              </Field>
              <Field label="Email" htmlFor="email" hint="Change this from account settings.">
                <Input id="email" defaultValue={initial.email} disabled />
              </Field>
              <Field label="Mobile number" htmlFor="phone">
                <Input id="phone" name="phone" type="tel" defaultValue={initial.phone} />
              </Field>
              <Field label="Current city" htmlFor="location">
                <Input id="location" name="location" defaultValue={initial.location} />
              </Field>
              <Field label="LinkedIn profile" htmlFor="linkedinUrl">
                <Input id="linkedinUrl" name="linkedinUrl" type="url" placeholder="https://linkedin.com/in/…" defaultValue={initial.linkedinUrl} />
              </Field>
              <Field label="Portfolio or GitHub" htmlFor="portfolioUrl">
                <Input id="portfolioUrl" name="portfolioUrl" type="url" placeholder="https://github.com/…" defaultValue={initial.portfolioUrl} />
              </Field>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Professional information" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Total experience (years)" htmlFor="totalExperienceYears">
                <Input id="totalExperienceYears" name="totalExperienceYears" type="number" min={0} max={60} step={0.5} defaultValue={initial.totalExperienceYears} />
              </Field>
              <Field label="Current job title" htmlFor="currentTitle">
                <Input id="currentTitle" name="currentTitle" defaultValue={initial.currentTitle} />
              </Field>
              <Field label="Previous job title" htmlFor="previousTitle">
                <Input id="previousTitle" name="previousTitle" defaultValue={initial.previousTitle} />
              </Field>
              <Field label="Current company" htmlFor="currentCompany">
                <Input id="currentCompany" name="currentCompany" defaultValue={initial.currentCompany} />
              </Field>
              <Field label="Current salary per year (optional)" htmlFor="currentSalary">
                <Input id="currentSalary" name="currentSalary" type="number" min={0} defaultValue={initial.currentSalary} />
              </Field>
              <Field label="Expected salary per year" htmlFor="expectedSalary">
                <Input id="expectedSalary" name="expectedSalary" type="number" min={0} defaultValue={initial.expectedSalary} />
              </Field>
              <Field label="Currency" htmlFor="salaryCurrency">
                <Select id="salaryCurrency" name="salaryCurrency" defaultValue={initial.salaryCurrency}>
                  {["INR", "USD", "EUR", "GBP", "AED", "SGD"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Notice period (days)" htmlFor="noticePeriodDays">
                <Input id="noticePeriodDays" name="noticePeriodDays" type="number" min={0} max={365} defaultValue={initial.noticePeriodDays} />
              </Field>
              <fieldset className="sm:col-span-2">
                <legend className="mb-1.5 text-sm font-medium">Employment type</legend>
                <div className="flex flex-wrap gap-4">
                  {TYPES.map(([v, l]) => (
                    <label key={v} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="employmentTypes" value={v} defaultChecked={initial.employmentTypes.includes(v)} className="size-4 accent-brand" />
                      {l}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </Panel>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save profile"}
            </Button>
          </div>
        </>
      )}
    </ActionForm>
  );
}
