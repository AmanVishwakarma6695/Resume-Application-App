import { PageTitle } from "@/components/ui/panel";
import { getSettings } from "@/lib/settings";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "System settings" };

export default async function SettingsPage() {
  const s = await getSettings();
  return (
    <>
      <PageTitle title="System settings" description="Changes apply immediately to new batches." />
      <SettingsForm initial={s} />
    </>
  );
}
