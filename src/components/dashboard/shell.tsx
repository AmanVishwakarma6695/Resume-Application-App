import Link from "next/link";
import { SideNav, SignOutButton, type NavItem } from "./nav";

export function Shell({
  nav,
  navTitle,
  user,
  home,
  extra,
  children,
}: {
  nav: NavItem[];
  navTitle: string;
  user: { name: string; email: string };
  home: string;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 lg:px-6">
          <Link href={home} className="font-semibold tracking-tight">
            Job Assistant
          </Link>
          <div className="flex items-center gap-4">
            {extra}
            <span className="hidden text-sm text-ink-soft sm:inline" title={user.email}>
              {user.name}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row lg:px-6">
        <aside className="lg:w-52 lg:shrink-0">
          <SideNav items={nav} title={navTitle} />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
