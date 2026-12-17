import { desc, eq } from "drizzle-orm";
import { PageTitle, Panel } from "@/components/ui/panel";
import { db } from "@/db";
import { auditLog, user } from "@/db/schema";

export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  const rows = await db
    .select({ l: auditLog, email: user.email })
    .from(auditLog)
    .leftJoin(user, eq(user.id, auditLog.actorId))
    .orderBy(desc(auditLog.createdAt))
    .limit(200);
  return (
    <>
      <PageTitle title="Audit log" description="Latest 200 security-relevant actions. Entries can't be edited." />
      <Panel className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-line text-left text-ink-soft">
            <tr>
              <th className="px-5 py-3 font-medium">When</th>
              <th className="px-2 py-3 font-medium">Who</th>
              <th className="px-2 py-3 font-medium">Action</th>
              <th className="px-2 py-3 font-medium">Target</th>
              <th className="px-5 py-3 font-medium">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(({ l, email }) => (
              <tr key={l.id}>
                <td className="px-5 py-2.5 whitespace-nowrap text-ink-soft">
                  {new Intl.DateTimeFormat("en-IN", { dateStyle: "short", timeStyle: "short" }).format(l.createdAt)}
                </td>
                <td className="px-2 py-2.5">{email ?? "deleted user"}</td>
                <td className="px-2 py-2.5 font-mono text-xs">{l.action}</td>
                <td className="px-2 py-2.5 text-ink-soft">{l.targetType ? `${l.targetType}:${l.targetId?.slice(0, 8)}` : "—"}</td>
                <td className="px-5 py-2.5 text-ink-faint">{l.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
