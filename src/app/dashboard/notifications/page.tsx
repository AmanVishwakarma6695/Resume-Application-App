import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ActionButton } from "@/components/action-form";
import { buttonVariants } from "@/components/ui/button";
import { Empty, PageTitle, Panel } from "@/components/ui/panel";
import { db } from "@/db";
import { notification } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { markAllNotificationsRead } from "@/server/account";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const u = await requireUser();
  const rows = await db.select().from(notification).where(eq(notification.userId, u.id)).orderBy(desc(notification.createdAt)).limit(100);
  return (
    <>
      <PageTitle
        title="Notifications"
        action={
          rows.some((r) => !r.readAt) ? (
            <ActionButton run={markAllNotificationsRead} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Mark all as read
            </ActionButton>
          ) : null
        }
      />
      <Panel>
        {rows.length === 0 ? (
          <Empty title="You're all caught up" body="Updates about your resumes and applications will appear here." />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((n) => {
              const body = (
                <>
                  <p className={cn("text-sm", n.readAt ? "text-ink-soft" : "font-semibold")}>{n.title}</p>
                  <p className="text-sm text-ink-soft">{n.body}</p>
                  <p className="mt-0.5 text-xs text-ink-faint">
                    {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(n.createdAt)}
                  </p>
                </>
              );
              return (
                <li key={n.id} className={cn(!n.readAt && "bg-brand-tint/40")}>
                  {n.href ? (
                    <Link href={n.href} className="block px-5 py-3 hover:bg-paper">
                      {body}
                    </Link>
                  ) : (
                    <div className="px-5 py-3">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
