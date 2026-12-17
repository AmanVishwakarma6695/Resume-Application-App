import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-form";
import { StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { db } from "@/db";
import { application, auditLog, job, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { formatDate } from "@/lib/utils";
import { setUserRole, setUserStatus } from "@/server/admin";
import { getProfileBundle, getUserStats } from "@/server/queries";

export default async function AdminUserPage({ params }: PageProps<"/admin/users/[id]">) {
  const { id } = await params;
  const admin = await requireAdmin();
  const [u] = await db
    .select({ id: user.id, name: user.name, email: user.email, phone: user.phone, location: user.location, role: user.role, banned: user.banned, banReason: user.banReason, createdAt: user.createdAt, emailVerified: user.emailVerified })
    .from(user)
    .where(eq(user.id, id));
  if (!u) notFound();
  const [bundle, stats, apps, activity] = await Promise.all([
    getProfileBundle(id),
    getUserStats(id),
    db.select({ a: application, j: job }).from(application).innerJoin(job, eq(job.id, application.jobId)).where(eq(application.userId, id)).orderBy(desc(application.updatedAt)).limit(20),
    db.select().from(auditLog).where(eq(auditLog.actorId, id)).orderBy(desc(auditLog.createdAt)).limit(15),
  ]);
  const status = u.banned ? (u.banReason === "DEACTIVATED" ? "DEACTIVATED" : "SUSPENDED") : "ACTIVE";

  return (
    <>
      <PageTitle title={u.name} description={`${u.email} · joined ${formatDate(u.createdAt)}`} />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Panel className="space-y-2 p-5 text-sm">
            <p><span className="text-ink-soft">Phone:</span> {u.phone ?? "—"}</p>
            <p><span className="text-ink-soft">Location:</span> {u.location ?? "—"}</p>
            <p><span className="text-ink-soft">Email verified:</span> {u.emailVerified ? "Yes" : "No"}</p>
            <p><span className="text-ink-soft">Profile:</span> {bundle.completion.percent}% complete</p>
            <p><span className="text-ink-soft">Resumes:</span> {bundle.resumes.length}</p>
            <p><span className="text-ink-soft">Role:</span> {u.role}</p>
            <p><span className="text-ink-soft">Status:</span> {status.toLowerCase()}</p>
          </Panel>
          {u.id !== admin.id ? (
            <Panel className="flex flex-wrap gap-2 p-5">
              {status !== "ACTIVE" ? (
                <ActionButton run={setUserStatus.bind(null, u.id, "ACTIVE")} success="Account activated" className={buttonVariants({ size: "sm" })}>
                  Activate
                </ActionButton>
              ) : (
                <>
                  <ActionButton run={setUserStatus.bind(null, u.id, "DEACTIVATED")} confirm="Deactivate this account? They will be signed out." success="Account deactivated" className={buttonVariants({ size: "sm", variant: "secondary" })}>
                    Deactivate
                  </ActionButton>
                  <ActionButton run={setUserStatus.bind(null, u.id, "SUSPENDED")} confirm="Suspend this account? They will be signed out." success="Account suspended" className={buttonVariants({ size: "sm", variant: "danger" })}>
                    Suspend
                  </ActionButton>
                </>
              )}
              {admin.role === "super_admin" ? (
                <ActionButton
                  run={setUserRole.bind(null, u.id, u.role === "admin" ? "user" : "admin")}
                  success="Role updated"
                  className={buttonVariants({ size: "sm", variant: "ghost" })}
                >
                  {u.role === "admin" ? "Remove admin role" : "Make admin"}
                </ActionButton>
              ) : null}
            </Panel>
          ) : null}
        </div>
        <div className="space-y-6">
          <Panel className="grid grid-cols-4 divide-x divide-line text-center">
            {[["Total", stats.total], ["Submitted", stats.submitted], ["Failed", stats.failed], ["Waiting", stats.pending]].map(([l, v]) => (
              <div key={l} className="py-4">
                <p className="text-xs text-ink-soft">{l}</p>
                <p className="text-xl font-semibold tabular-nums">{v}</p>
              </div>
            ))}
          </Panel>
          <Panel>
            <PanelHeader title="Recent applications" />
            <ul className="divide-y divide-line">
              {apps.map(({ a, j }) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <span className="truncate">{j.title} · {j.company}</span>
                  <StatusBadge status={a.status} />
                </li>
              ))}
              {apps.length === 0 ? <li className="px-5 py-4 text-sm text-ink-soft">None.</li> : null}
            </ul>
          </Panel>
          <Panel>
            <PanelHeader title="Recent activity" />
            <ul className="divide-y divide-line text-sm">
              {activity.map((l) => (
                <li key={l.id} className="flex justify-between px-5 py-2.5">
                  <span>{l.action}</span>
                  <span className="text-ink-faint">{formatDate(l.createdAt)}</span>
                </li>
              ))}
              {activity.length === 0 ? <li className="px-5 py-4 text-ink-soft">None.</li> : null}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
