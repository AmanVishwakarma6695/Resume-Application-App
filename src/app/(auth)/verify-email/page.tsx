import Link from "next/link";

export default function VerifyEmailPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Verify your email</h1>
      <p className="mt-2 text-sm text-ink-soft">
        Open the link we emailed you to activate your account. If it expired, sign in and we&apos;ll offer to send a new one.
      </p>
      <Link href="/sign-in" className="mt-6 inline-block text-sm text-brand hover:underline">
        Go to sign in
      </Link>
    </>
  );
}
