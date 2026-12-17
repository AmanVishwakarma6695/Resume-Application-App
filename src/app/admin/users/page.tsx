import Link from "next/link";
import { count, desc, eq, ilike, or } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { PageTitle, Panel } from "@/components/ui/panel";
import { db } from "@/db";
import { application, user } from "@/db/schema";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      banReason: user.banReason,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      apps: count(application.id),
    })
    .from(user)
    .leftJoin(application, eq(application.userId, user.id))
    .where(q ? or(ilike(user.email, `%${q}%`), ilike(user.name, `%${q}%`)) : undefined)
    .groupBy(user.id)
    .orderBy(desc(user.createdAt))
    .limit(100);

  return (
    <>
      <PageTitle title="Users" description="Passwords and session tokens are never shown here." />
      <form className="mb-4 max-w-sm">
        <Input name="q" defaultValue={q} placeholder="Search by name or email" aria-label="Search users" />
      </form>
      <Panel className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-line text-left text-ink-soft">
            <tr>
              <th className="px-5 py-3 font-medium">Name</th>
              <th className="px-2 py-3 font-medium">Email</th>
              <th className="px-2 py-3 font-medium">Applications</th>
              <th className="px-2 py-3 font-medium">Joined</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-paper">
                <td className="px-5 py-3 font-medium">
                  <Link href={`/admin/users/${u.id}`} className="hover:underline">
                    {u.name}
                  </Link>
                  {u.role !== "user" ? <Badge tone="info" className="ml-2">{u.role}</Badge> : null}
                </td>
                <td className="px-2 py-3 text-ink-soft">
                  {u.email}
                  {!u.emailVerified ? <span className="ml-1 text-xs text-ink-faint">(unverified)</span> : null}
                </td>
                <td className="px-2 py-3 tabular-nums">{u.apps}</td>
                <td className="px-2 py-3 text-ink-soft">{formatDate(u.createdAt)}</td>
                <td className="px-5 py-3">
                  {u.banned ? <Badge tone="bad">{u.banReason === "DEACTIVATED" ? "Deactivated" : "Suspended"}</Badge> : <Badge tone="good">Active</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
