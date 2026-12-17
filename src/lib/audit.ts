import "server-only";
import { headers } from "next/headers";
import { db } from "@/db";
import { auditLog } from "@/db/schema";

export async function audit(
  actorId: string | null,
  action: string,
  target?: { type: string; id: string },
  meta?: Record<string, unknown>,
) {
  let ip: string | null = null;
  try {
    const h = await headers();
    ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  } catch {
    // Called outside a request (background job) — no IP available.
  }
  await db.insert(auditLog).values({
    actorId,
    action,
    targetType: target?.type,
    targetId: target?.id,
    ip,
    meta: meta ?? null,
  });
}
