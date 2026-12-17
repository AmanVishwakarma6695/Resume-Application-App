"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { confirmSubmitted } from "@/server/apply";

export function CopyBlock({ text }: { text: string }) {
  return (
    <div className="px-5 py-4">
      <p className="whitespace-pre-line text-sm leading-relaxed">{text}</p>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          toast.success("Copied");
        }}
      >
        Copy cover letter
      </Button>
    </div>
  );
}

export function ConfirmSubmitted({ applicationId }: { applicationId: string }) {
  const [ref, setRef] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="mt-5 flex flex-col gap-2 border-t border-marigold/30 pt-4 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor="ref" className="mb-1.5 block text-sm font-medium">
          Confirmation number or note (optional)
        </label>
        <Input id="ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. Application ID shown after submitting" />
      </div>
      <Button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await confirmSubmitted(applicationId, ref);
            if (r.ok) {
              toast.success("Marked as submitted");
              router.refresh();
            } else toast.error(r.error);
          })
        }
      >
        I submitted it
      </Button>
    </div>
  );
}
