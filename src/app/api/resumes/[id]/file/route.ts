import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { resume } from "@/db/schema";
import { getSessionUser, isAdmin } from "@/lib/session";
import { signedUrl } from "@/lib/storage";

export const runtime = "nodejs";

/** Redirects the owner to a 5-minute signed URL. The bucket is never public. */
export async function GET(_req: Request, ctx: RouteContext<"/api/resumes/[id]/file">) {
  const { id } = await ctx.params;
  const u = await getSessionUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const [r] = await db
    .select()
    .from(resume)
    .where(isAdmin(u) ? eq(resume.id, id) : and(eq(resume.id, id), eq(resume.userId, u.id)));
  if (!r) return new Response("Not found", { status: 404 });
  return Response.redirect(await signedUrl(r.fileKey, r.fileName), 302);
}
