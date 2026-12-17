"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold">This page failed to load</h1>
      <p className="mt-2 text-ink-soft">Try again. If it keeps happening, contact support with code {error.digest ?? "unknown"}.</p>
      <button onClick={reset} className="mt-6 rounded-[var(--radius-md)] bg-brand px-4 py-2 text-sm font-medium text-white">
        Try again
      </button>
    </main>
  );
}
