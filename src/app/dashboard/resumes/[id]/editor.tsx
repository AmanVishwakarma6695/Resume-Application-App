"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Panel, PanelHeader } from "@/components/ui/panel";
import type { ParsedResume } from "@/lib/ai/schemas";
import { confirmResume } from "@/server/resumes";

const splitList = (s: string) =>
  s
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

export function ResumeEditor({ id, initial, confirmed }: { id: string; initial: ParsedResume; confirmed: boolean }) {
  const [data, setData] = useState<ParsedResume>(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = <K extends keyof ParsedResume>(k: K, v: ParsedResume[K]) => setData((d) => ({ ...d, [k]: v }));

  function save() {
    start(async () => {
      const r = await confirmResume(id, JSON.stringify(data));
      if (r.ok) {
        toast.success("Resume details confirmed");
        router.refresh();
      } else toast.error(r.error);
    });
  }

  return (
    <div className="space-y-6">
      <Panel>
        <PanelHeader title="Summary and skills" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Total experience (years)" htmlFor="exp">
            <Input id="exp" type="number" min={0} step={0.5} value={data.totalExperienceYears} onChange={(e) => set("totalExperienceYears", Number(e.target.value))} />
          </Field>
          <Field label="Location" htmlFor="loc">
            <Input id="loc" value={data.location} onChange={(e) => set("location", e.target.value)} />
          </Field>
          <Field label="Summary" htmlFor="summary" className="sm:col-span-2">
            <Textarea id="summary" rows={3} value={data.summary} onChange={(e) => set("summary", e.target.value)} />
          </Field>
          <Field label="Skills" htmlFor="skills" hint="Comma separated. Only list skills you really have." className="sm:col-span-2">
            <Textarea id="skills" rows={3} defaultValue={data.skills.join(", ")} onBlur={(e) => set("skills", splitList(e.target.value))} />
          </Field>
          <Field label="Roles you fit" htmlFor="roles" hint="Used to search for jobs." className="sm:col-span-2">
            <Input id="roles" defaultValue={data.suggestedRoles.join(", ")} onBlur={(e) => set("suggestedRoles", splitList(e.target.value))} />
          </Field>
          <Field label="Certifications" htmlFor="certs" className="sm:col-span-2">
            <Input id="certs" defaultValue={data.certifications.join(", ")} onBlur={(e) => set("certifications", splitList(e.target.value))} />
          </Field>
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Experience"
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => set("experience", [...data.experience, { company: "", title: "", startDate: "", endDate: "", highlights: [] }])}
            >
              Add role
            </Button>
          }
        />
        <div className="divide-y divide-line">
          {data.experience.map((e, i) => {
            const update = (patch: Partial<typeof e>) => set("experience", data.experience.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <div key={i} className="grid gap-3 p-5 sm:grid-cols-4">
                <Field label="Company" htmlFor={`c${i}`} className="sm:col-span-2">
                  <Input id={`c${i}`} value={e.company} onChange={(ev) => update({ company: ev.target.value })} />
                </Field>
                <Field label="Title" htmlFor={`t${i}`} className="sm:col-span-2">
                  <Input id={`t${i}`} value={e.title} onChange={(ev) => update({ title: ev.target.value })} />
                </Field>
                <Field label="Start" htmlFor={`s${i}`}>
                  <Input id={`s${i}`} value={e.startDate} onChange={(ev) => update({ startDate: ev.target.value })} />
                </Field>
                <Field label="End" htmlFor={`e${i}`}>
                  <Input id={`e${i}`} value={e.endDate} onChange={(ev) => update({ endDate: ev.target.value })} />
                </Field>
                <Field label="Highlights" htmlFor={`h${i}`} hint="One per line" className="sm:col-span-4">
                  <Textarea
                    id={`h${i}`}
                    rows={4}
                    defaultValue={e.highlights.join("\n")}
                    onBlur={(ev) => update({ highlights: ev.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })}
                  />
                </Field>
                <div className="sm:col-span-4">
                  <button type="button" className="text-sm text-bad hover:underline" onClick={() => set("experience", data.experience.filter((_, j) => j !== i))}>
                    Remove this role
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Education" />
        <div className="divide-y divide-line">
          {data.education.length === 0 ? <p className="p-5 text-sm text-ink-soft">None found.</p> : null}
          {data.education.map((ed, i) => {
            const update = (patch: Partial<typeof ed>) => set("education", data.education.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <div key={i} className="grid gap-3 p-5 sm:grid-cols-4">
                <Field label="Degree" htmlFor={`d${i}`}>
                  <Input id={`d${i}`} value={ed.degree} onChange={(ev) => update({ degree: ev.target.value })} />
                </Field>
                <Field label="Field" htmlFor={`f${i}`}>
                  <Input id={`f${i}`} value={ed.field} onChange={(ev) => update({ field: ev.target.value })} />
                </Field>
                <Field label="Institution" htmlFor={`in${i}`}>
                  <Input id={`in${i}`} value={ed.institution} onChange={(ev) => update({ institution: ev.target.value })} />
                </Field>
                <Field label="Year" htmlFor={`y${i}`}>
                  <Input id={`y${i}`} value={ed.year} onChange={(ev) => update({ year: ev.target.value })} />
                </Field>
              </div>
            );
          })}
        </div>
      </Panel>

      <div className="flex items-center justify-end gap-3">
        {confirmed ? <span className="text-sm text-good">Confirmed</span> : null}
        <Button onClick={save} disabled={pending}>
          {pending ? "Saving…" : confirmed ? "Save changes" : "Confirm details"}
        </Button>
      </div>
    </div>
  );
}
