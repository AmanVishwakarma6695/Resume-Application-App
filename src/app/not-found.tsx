import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-ink-soft">The link may be broken, or the item was deleted.</p>
      <Link href="/dashboard" className="mt-6 inline-block text-brand hover:underline">Go to dashboard</Link>
    </main>
  );
}
