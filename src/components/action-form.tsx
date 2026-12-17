"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/server/action";

/** A <form> that calls a server action, shows a toast with the outcome and refreshes the page data. */
export function ActionForm({
  action,
  success = "Saved",
  children,
  className,
  onDone,
}: {
  action: (form: FormData) => Promise<ActionResult<unknown>>;
  success?: string;
  children: (pending: boolean) => React.ReactNode;
  className?: string;
  onDone?: () => void;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        start(async () => {
          const r = await action(form);
          if (r.ok) {
            toast.success(success);
            onDone?.();
            router.refresh();
          } else toast.error(r.error);
        });
      }}
    >
      {children(pending)}
    </form>
  );
}

/** A button that runs a server action with no form fields. */
export function ActionButton({
  run,
  success,
  confirm,
  children,
  className,
}: {
  run: () => Promise<ActionResult<unknown>>;
  success?: string;
  confirm?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      className={className}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = await run();
          if (r.ok) {
            if (success) toast.success(success);
            router.refresh();
          } else toast.error(r.error);
        });
      }}
    >
      {children}
    </button>
  );
}
