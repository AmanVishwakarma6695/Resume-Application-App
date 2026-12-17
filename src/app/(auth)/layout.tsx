import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8 text-lg font-semibold tracking-tight">
        Job Assistant
      </Link>
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-8">{children}</div>
    </div>
  );
}
