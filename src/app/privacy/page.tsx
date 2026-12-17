import Link from "next/link";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 leading-relaxed">
      <Link href="/" className="text-sm text-brand hover:underline">Job Assistant</Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="mt-2 text-sm text-ink-faint">Template: have it reviewed by a lawyer before launch.</p>
      <h2 className="mt-8 text-lg font-semibold">What we collect</h2>
      <p className="mt-2 text-ink-soft">Your account details, professional profile, job preferences, the resumes you upload, and the applications we prepare for you.</p>
      <h2 className="mt-6 text-lg font-semibold">How we use it</h2>
      <p className="mt-2 text-ink-soft">To find and score jobs, tailor applications from your real experience, and submit them only after you approve. Resume text is processed by our AI provider (Anthropic) for these purposes only.</p>
      <h2 className="mt-6 text-lg font-semibold">What we never do</h2>
      <p className="mt-2 text-ink-soft">Sell your data, store your job-portal passwords, or submit an application you did not approve.</p>
      <h2 className="mt-6 text-lg font-semibold">Your rights</h2>
      <p className="mt-2 text-ink-soft">Download your data or delete your account at any time from Account settings. Deleted accounts are removed with their files immediately. Inactive accounts are purged after 24 months.</p>
    </main>
  );
}
