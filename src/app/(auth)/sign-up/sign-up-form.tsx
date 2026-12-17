"use client";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { GoogleButton } from "@/components/auth/google-button";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { signUp } from "@/lib/auth-client";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name"),
  email: z.email("Enter a valid email"),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid mobile number"),
  location: z.string().trim().min(2, "Enter your current city"),
  password: z.string().min(10, "Use at least 10 characters").max(128),
  consent: z.literal("on", { error: "Please accept the terms and privacy policy" }),
});

export function SignUpForm({ googleEnabled }: { googleEnabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = schema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setBusy(true);
    const { name, email, password, phone, location } = parsed.data;
    const { error } = await signUp.email({ name, email, password, phone, location, callbackURL: "/dashboard" });
    setBusy(false);
    if (error) {
      toast.error(error.message ?? "Could not create the account.");
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div>
        <h1 className="text-xl font-semibold">Check your inbox</h1>
        <p className="mt-2 text-sm text-ink-soft">
          We sent a verification link to <strong className="text-ink">{sentTo}</strong>. Open it to activate your account. The link is
          valid for 24 hours.
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Create your account</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Full name" htmlFor="name" error={errors.name}>
          <Input id="name" name="name" autoComplete="name" required />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mobile number" htmlFor="phone" error={errors.phone}>
            <Input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" required />
          </Field>
          <Field label="Current city" htmlFor="location" error={errors.location}>
            <Input id="location" name="location" autoComplete="address-level2" required />
          </Field>
        </div>
        <Field label="Password" htmlFor="password" hint="At least 10 characters." error={errors.password}>
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
        </Field>
        <label className="flex items-start gap-2 text-sm text-ink-soft">
          <input type="checkbox" name="consent" className="mt-0.5 size-4 accent-brand" />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="text-brand underline">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-brand underline">
              privacy policy
            </Link>
            .
          </span>
        </label>
        {errors.consent ? <p className="text-xs text-bad">{errors.consent}</p> : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>
      {googleEnabled ? (
        <div className="mt-4">
          <GoogleButton />
        </div>
      ) : null}
      <p className="mt-6 text-center text-sm text-ink-soft">
        Already registered?{" "}
        <Link href="/sign-in" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
