import { notFound } from "next/navigation";
import { SETTINGS_TABS } from "@/lib/tabs";
import { SettingsView } from "@/components/views/settings";
export const metadata = { title: "Settings" };
export default async function Page({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  if (!Object.hasOwn(SETTINGS_TABS, tab)) notFound();
  return <SettingsView tab={tab} />;
}
