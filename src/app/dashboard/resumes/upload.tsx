"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/ui/panel";
import { uploadResume } from "@/server/resumes";

export function UploadResume() {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [drag, setDrag] = useState(false);
  const router = useRouter();

  function send(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("Files must be under 5 MB.");
    const form = new FormData();
    form.set("file", file);
    start(async () => {
      const r = await uploadResume(form);
      if (r.ok) {
        toast.success("Uploaded. We're reading it now; this usually takes under a minute.");
        router.push(`/dashboard/resumes/${r.data!.id}`);
      } else toast.error(r.error);
      if (input.current) input.current.value = "";
    });
  }

  return (
    <Panel
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        send(e.dataTransfer.files[0]);
      }}
      className={`flex flex-col items-center justify-center border-dashed px-6 py-10 text-center ${drag ? "border-brand bg-brand-tint" : ""}`}
    >
      <p className="font-medium">{pending ? "Uploading…" : "Drop your resume here"}</p>
      <p className="mt-1 text-sm text-ink-soft">PDF or DOCX, up to 5 MB</p>
      <label className="mt-4 inline-flex h-10 cursor-pointer items-center rounded-[var(--radius-md)] bg-brand px-4 text-sm font-medium text-white hover:bg-brand-strong">
        Choose file
        <input
          ref={input}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          disabled={pending}
          onChange={(e) => send(e.target.files?.[0])}
        />
      </label>
    </Panel>
  );
}
