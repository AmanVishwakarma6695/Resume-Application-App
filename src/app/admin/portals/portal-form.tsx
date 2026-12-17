"use client";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { savePortal } from "@/server/admin";

export function PortalForm({ help }: { help: Record<string, { help: string; canApply: boolean }> }) {
  const [type, setType] = useState("GREENHOUSE");
  const [key, setKey] = useState(0);
  return (
    <ActionForm key={key} action={savePortal} success="Portal saved" onDone={() => setKey((k) => k + 1)} className="grid gap-4 p-5 md:grid-cols-4">
      {(pending) => (
        <>
          <Field label="Name" htmlFor="pname">
            <Input id="pname" name="name" placeholder="Stripe Careers" required />
          </Field>
          <Field label="Source type" htmlFor="ptype">
            <Select id="ptype" name="type" value={type} onChange={(e) => setType(e.target.value)}>
              {Object.keys(help).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Integration" htmlFor="ptier" hint={help[type]?.canApply ? undefined : "Only Assisted is available for this source."}>
            <Select id="ptier" name="tier" defaultValue="ASSISTED">
              <option value="ASSISTED">Assisted (user makes final click)</option>
              <option value="BROWSER">Browser automation (where permitted)</option>
              <option value="API" disabled={!help[type]?.canApply}>
                Authorized API
              </option>
            </Select>
          </Field>
          <Field label="Rate limit (requests/min)" htmlFor="prate">
            <Input id="prate" name="rateLimitPerMin" type="number" min={1} max={600} defaultValue={30} />
          </Field>
          <Field label="Config (JSON)" htmlFor="pconfig" hint={help[type]?.help} className="md:col-span-3">
            <Textarea id="pconfig" name="config" rows={2} className="font-mono text-xs" defaultValue="{}" />
          </Field>
          <div className="flex items-end">
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Saving…" : "Add portal"}
            </Button>
          </div>
        </>
      )}
    </ActionForm>
  );
}
