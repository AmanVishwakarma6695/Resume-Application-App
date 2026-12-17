import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notification, user } from "@/db/schema";
import { env } from "@/env";
import { sendEmail } from "@/lib/email";
import { getSettings } from "@/lib/settings";

type Notice = {
  type: string;
  title: string;
  body: string;
  href?: string;
  email?: boolean;
};

/** Writes an in-app notification and, when enabled, emails the user. Never throws on email failure. */
export async function notifyUser(userId: string, n: Notice) {
  await db.insert(notification).values({ userId, type: n.type, title: n.title, body: n.body, href: n.href });
  if (!n.email) return;
  try {
    const settings = await getSettings();
    if (!settings.emailNotifications) return;
    const [u] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId));
    if (!u) return;
    await sendEmail({
      to: u.email,
      subject: n.title,
      title: n.title,
      paragraphs: [`Hi ${u.name},`, n.body],
      cta: n.href ? { label: "Open dashboard", url: `${env().APP_URL}${n.href}` } : undefined,
    });
  } catch (err) {
    console.error("[notify] email failed", err);
  }
}
