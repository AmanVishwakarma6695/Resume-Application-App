import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

const steps = [
  { title: "Upload your resume", body: "We read it with AI and turn it into a profile you can check and correct." },
  { title: "Review your matches", body: "Every job gets a match score with the skills you have and the ones you're missing." },
  { title: "Approve the shortlist", body: "Pick how many to apply for. Untick anything you don't want. Nothing is sent without your yes." },
  { title: "Apply with tailored documents", body: "Each application gets its own resume emphasis and cover letter, built only from your real experience." },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Job Assistant
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/sign-in" className={buttonVariants({ variant: "ghost" })}>
            Sign in
          </Link>
          <Link href="/sign-up" className={buttonVariants()}>
            Create account
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-20 pt-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div>
            <h1 className="max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl">
              Ten relevant applications, one review screen.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
              Upload your resume once. We find jobs on company career sites, score how well you fit, and prepare a
              tailored application for each one you approve.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/sign-up" className={buttonVariants({ size: "lg" })}>
                Start with your resume
              </Link>
              <Link href="/sign-in" className={buttonVariants({ size: "lg", variant: "secondary" })}>
                I have an account
              </Link>
            </div>
          </div>

          {/* The product's core moment: the approval table. */}
          <div className="rounded-[var(--radius-lg)] border border-line bg-paper p-4 shadow-[0_1px_0_#e2e5eb]">
            <div className="mb-3 flex items-baseline justify-between px-1">
              <p className="text-sm font-semibold">Confirm & apply</p>
              <p className="text-xs text-ink-faint">5 of 5 selected</p>
            </div>
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface">
              {[
                ["QA Automation Engineer", "Company A", 95],
                ["SDET", "Company B", 91],
                ["Test Engineer", "Company C", 88],
                ["QA Engineer", "Company D", 82],
                ["Automation Engineer", "Company E", 78],
              ].map(([role, company, score]) => (
                <li key={role as string} className="flex items-center gap-3 px-3 py-2.5">
                  <span aria-hidden className="grid size-4 place-items-center rounded bg-brand text-[10px] text-white">
                    ✓
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{role}</span>
                    <span className="block text-xs text-ink-faint">{company}</span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{score}%</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-[var(--radius-md)] bg-brand px-4 py-2.5 text-center text-sm font-medium text-white">
              Confirm & apply to 5 jobs
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-paper">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
            <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((s, i) => (
                <li key={s.title}>
                  <span className="text-sm font-semibold text-brand tabular-nums">Step {i + 1}</span>
                  <h3 className="mt-1 font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight">Honest by design</h2>
            <p className="mt-3 leading-relaxed text-ink-soft">
              We only mark an application as submitted when the portal confirms it or you do. We never add skills you
              don&apos;t have, never store your job-portal passwords, and never bypass a CAPTCHA. When a site needs you,
              we tell you exactly what to do.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-6 py-6 text-sm text-ink-faint">
          <span>© {new Date().getFullYear()} Job Assistant</span>
          <span className="flex gap-4">
            <Link href="/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
