"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { GoogleButton } from "@/components/auth/google-button";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { authClient, signIn } from "@/lib/auth-client";

function Form({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [unverified, setUnverified] = useState<string | null>(null);
  const suspended = params.get("error") === "suspended";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    setBusy(true);
    const { error } = await signIn.email({ email, password: String(form.get("password")) });
    setBusy(false);
    if (error) {
      if (error.status === 403) {
        setUnverified(email);
        return;
      }
      toast.error(error.status === 429 ? "Too many attempts. Try again in 15 minutes." : "Email or password is incorrect.");
      return;
    }
    router.replace(params.get("next")?.startsWith("/") ? params.get("next")! : "/dashboard");
    router.refresh();
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Sign in</h1>
      {suspended ? <p className="mt-3 rounded-md bg-bad-tint p-3 text-sm text-bad">This account is suspended. Contact support.</p> : null}
      {unverified ? (
        <div className="mt-3 rounded-md bg-marigold-tint p-3 text-sm">
          Please verify your email first.{" "}
          <button
            className="font-medium underline"
            onClick={async () => {
              await authClient.sendVerificationEmail({ email: unverified, callbackURL: "/dashboard" });
              toast.success("Verification email sent.");
            }}
          >
            Resend link
          </button>
        </div>
      ) : null}
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm text-brand hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      {googleEnabled ? (
        <div className="mt-4">
          <GoogleButton />
        </div>
      ) : null}
      <p className="mt-6 text-center text-sm text-ink-soft">
        New here?{" "}
        <Link href="/sign-up" className="font-medium text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}

export function SignInForm(props: { googleEnabled: boolean }) {
  return (
    <Suspense>
      <Form {...props} />
    </Suspense>
  );
}
