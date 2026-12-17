"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import { deleteAccount } from "@/server/account";

export function ChangePassword() {
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-4 p-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const form = e.currentTarget;
        const newPassword = String(f.get("new"));
        if (newPassword.length < 10) return void toast.error("Use at least 10 characters.");
        start(async () => {
          const { error } = await authClient.changePassword({
            currentPassword: String(f.get("current")),
            newPassword,
            revokeOtherSessions: true,
          });
          if (error) toast.error(error.message ?? "Could not change the password.");
          else {
            toast.success("Password changed. Other devices were signed out.");
            form.reset();
          }
        });
      }}
    >
      <Field label="Current password" htmlFor="current">
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" htmlFor="new" hint="At least 10 characters.">
        <Input id="new" name="new" type="password" autoComplete="new-password" required />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}

export function SignOutEverywhere() {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        await authClient.revokeSessions();
        router.replace("/sign-in");
      }}
    >
      Sign out of all devices
    </Button>
  );
}

export function DeleteAccount({ email }: { email: string }) {
  const [value, setValue] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
      <Field label={`Type ${email} to confirm`} htmlFor="confirm-email" className="flex-1">
        <Input id="confirm-email" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
      </Field>
      <Button
        variant="danger"
        disabled={pending || value.trim().toLowerCase() !== email.toLowerCase()}
        onClick={() =>
          start(async () => {
            const r = await deleteAccount(value);
            if (r.ok) {
              toast.success("Your account has been deleted.");
              router.replace("/");
            } else toast.error(r.error);
          })
        }
      >
        Delete my account
      </Button>
    </div>
  );
}
