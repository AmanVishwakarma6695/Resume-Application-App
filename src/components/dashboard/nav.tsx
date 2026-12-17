"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/auth-client";

export type NavItem = { href: string; label: string; badge?: number };

export function SideNav({ items, title }: { items: NavItem[]; title: string }) {
  const path = usePathname();
  return (
    <nav aria-label={title} className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {items.map((it) => {
        const active = it.href === path || (it.href !== "/dashboard" && it.href !== "/admin" && path.startsWith(it.href));
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center justify-between gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-sm whitespace-nowrap",
              active ? "bg-brand-tint font-medium text-brand-strong" : "text-ink-soft hover:bg-paper hover:text-ink",
            )}
          >
            {it.label}
            {it.badge ? (
              <span className="rounded-full bg-marigold px-1.5 text-[11px] font-semibold text-white tabular-nums">{it.badge}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      className="text-sm text-ink-soft hover:text-ink"
      onClick={async () => {
        await signOut();
        router.replace("/sign-in");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
