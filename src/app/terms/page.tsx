import Link from "next/link";

export const metadata = { title: "Terms" };

export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 leading-relaxed">
      <Link href="/" className="text-sm text-brand hover:underline">Job Assistant</Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Terms of use</h1>
      <p className="mt-2 text-sm text-ink-faint">Template: have it reviewed by a lawyer before launch.</p>
      <p className="mt-6 text-ink-soft">You are responsible for the accuracy of your profile and resume. You authorise us to prepare and, where the employer allows, submit applications for jobs you explicitly approve. We respect each job site&apos;s terms: when a site requires you to act (login, CAPTCHA, verification), we pause and ask you. Do not use the service to submit false information or to spam employers.</p>
    </main>
  );
}
