import { eq } from "drizzle-orm";
import { PageTitle } from "@/components/ui/panel";
import { db } from "@/db";
import { portal } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { getProfileBundle } from "@/server/queries";
import { PreferencesForm } from "./preferences-form";

export const metadata = { title: "Job preferences" };

export default async function PreferencesPage() {
  const u = await requireUser();
  const [{ preference }, portals] = await Promise.all([
    getProfileBundle(u.id),
    db.select({ id: portal.id, name: portal.name }).from(portal).where(eq(portal.enabled, true)).orderBy(portal.name),
  ]);
  return (
    <>
      <PageTitle title="Job preferences" description="We only shortlist jobs that fit these. Separate multiple values with commas." />
      <PreferencesForm
        portals={portals}
        initial={{
          titles: preference?.titles.join(", ") ?? "",
          industries: preference?.industries.join(", ") ?? "",
          locations: preference?.locations.join(", ") ?? "",
          companies: preference?.companies.join(", ") ?? "",
          minSalary: preference?.minSalary?.toString() ?? "",
          experienceLevel: preference?.experienceLevel ?? "",
          workModes: preference?.workModes ?? [],
          portalIds: preference?.portalIds ?? [],
        }}
      />
    </>
  );
}
