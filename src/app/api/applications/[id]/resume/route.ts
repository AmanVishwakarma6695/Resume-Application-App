import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { application, job, resume } from "@/db/schema";
import type { ParsedResume, Tailored } from "@/lib/ai/schemas";
import { renderResumePdf } from "@/lib/pdf";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** Renders the tailored resume for one application as a PDF, on demand (nothing extra stored). */
export async function GET(_req: Request, ctx: RouteContext<"/api/applications/[id]/resume">) {
  const { id } = await ctx.params;
  const u = await getSessionUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const [row] = await db
    .select({ a: application, r: resume, j: job })
    .from(application)
    .innerJoin(job, eq(job.id, application.jobId))
    .leftJoin(resume, eq(resume.id, application.resumeId))
    .where(and(eq(application.id, id), eq(application.userId, u.id)));
  if (!row?.r?.parsed) return new Response("Not found", { status: 404 });
  const pdf = await renderResumePdf(row.r.parsed as ParsedResume, row.a.tailoredResume as Tailored | null);
  const name = `${(row.r.parsed as ParsedResume).fullName || "resume"} - ${row.j.company}.pdf`.replace(/[^\w.\- ]/g, "_");
  return new Response(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" },
  });
}
