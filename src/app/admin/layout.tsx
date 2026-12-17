import Link from "next/link";
import { Shell } from "@/components/dashboard/shell";
import { requireAdmin } from "@/lib/session";

// Always rendered per request: every page here reads the signed-in user.
export const dynamic = "force-dynamic";

export const metadata = { title: { default: "Admin", template: "%s · Admin" } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireAdmin();
  return (
    <Shell
      home="/admin"
      navTitle="Admin"
      user={u}
      nav={[
        { href: "/admin", label: "Overview" },
        { href: "/admin/users", label: "Users" },
        { href: "/admin/portals", label: "Job portals" },
        { href: "/admin/automation", label: "Automation" },
        { href: "/admin/settings", label: "System settings" },
        { href: "/admin/audit", label: "Audit log" },
      ]}
      extra={
        <Link href="/dashboard" className="text-sm font-medium text-brand hover:underline">
          My dashboard
        </Link>
      }
    >
      {children}
    </Shell>
  );
}
