import { PageTitle } from "@/components/ui/panel";
import { requireUser } from "@/lib/session";
import { getProfileBundle } from "@/server/queries";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const u = await requireUser();
  const { user, profile } = await getProfileBundle(u.id);
  return (
    <>
      <PageTitle title="Profile" description="Used to fill applications and to judge which jobs fit you. Update it whenever something changes." />
      <ProfileForm
        initial={{
          name: user.name,
          email: user.email,
          phone: user.phone ?? "",
          location: user.location ?? "",
          linkedinUrl: profile?.linkedinUrl ?? "",
          portfolioUrl: profile?.portfolioUrl ?? "",
          totalExperienceYears: profile?.totalExperienceYears?.toString() ?? "",
          currentTitle: profile?.currentTitle ?? "",
          previousTitle: profile?.previousTitle ?? "",
          currentCompany: profile?.currentCompany ?? "",
          currentSalary: profile?.currentSalary?.toString() ?? "",
          expectedSalary: profile?.expectedSalary?.toString() ?? "",
          salaryCurrency: profile?.salaryCurrency ?? "INR",
          noticePeriodDays: profile?.noticePeriodDays?.toString() ?? "",
          employmentTypes: profile?.employmentTypes ?? [],
        }}
      />
    </>
  );
}
