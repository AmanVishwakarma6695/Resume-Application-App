import Link from "next/link";
import { Shell } from "@/components/dashboard/shell";
import { isAdmin, requireUser } from "@/lib/session";
import { getUnreadCount, getUserStats } from "@/server/queries";

// Always rendered per request: every page here reads the signed-in user.
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const [unread, stats] = await Promise.all([getUnreadCount(u.id), getUserStats(u.id)]);
  return (
    <Shell
      home="/dashboard"
      navTitle="Dashboard"
      user={u}
      nav={[
        { href: "/dashboard", label: "Overview" },
        { href: "/dashboard/apply", label: "Apply for jobs" },
        { href: "/dashboard/applications", label: "Applications", badge: stats.actionRequired },
        { href: "/dashboard/matches", label: "Job matches" },
        { href: "/dashboard/resumes", label: "Resumes" },
        { href: "/dashboard/profile", label: "Profile" },
        { href: "/dashboard/preferences", label: "Job preferences" },
        { href: "/dashboard/notifications", label: "Notifications", badge: unread },
        { href: "/dashboard/settings", label: "Account settings" },
      ]}
      extra={
        isAdmin(u) ? (
          <Link href="/admin" className="text-sm font-medium text-brand hover:underline">
            Admin
          </Link>
        ) : null
      }
    >
      {!u.emailVerified ? (
        <p className="mb-6 rounded-[var(--radius-md)] bg-marigold-tint px-4 py-3 text-sm">
          Verify your email to start applying. Check your inbox for the link we sent to {u.email}.
        </p>
      ) : null}
      {children}
    </Shell>
  );
}
