import { PageTitle, Panel, PanelHeader } from "@/components/ui/panel";
import { requireUser } from "@/lib/session";
import { ChangePassword, DeleteAccount, SignOutEverywhere } from "./client";

export const metadata = { title: "Account settings" };

export default async function SettingsPage() {
  const u = await requireUser();
  return (
    <>
      <PageTitle title="Account settings" description={u.email} />
      <div className="space-y-6">
        <Panel>
          <PanelHeader title="Password" />
          <ChangePassword />
        </Panel>
        <Panel>
          <PanelHeader title="Sessions" description="Sign out on every device, for example after using a shared computer." />
          <div className="p-5">
            <SignOutEverywhere />
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="Your data" description="Download everything we store about you as a JSON file." />
          <div className="p-5">
            <a href="/api/account/export" className="text-sm font-medium text-brand hover:underline">
              Download my data
            </a>
          </div>
        </Panel>
        <Panel className="border-bad/30">
          <PanelHeader title="Delete account" description="Permanently removes your profile, resumes, applications and history. This can't be undone." />
          <DeleteAccount email={u.email} />
        </Panel>
      </div>
    </>
  );
}
