import { redirect } from "next/navigation";
import { pageContext } from "@/lib/page-context";
import { can } from "@/lib/permissions";
import { Onboarding } from "@/components/views/onboarding";
import { AuthShell } from "@/components/site";
export const metadata = { title: "Set up your workspace", robots: { index: false } };
export default async function Page() {
  const { workspace: w, role } = await pageContext();
  if (!can(role, "manage")) redirect("/dashboard");
  return <AuthShell wide><Onboarding workspace={{ niche: w.niche, audience: w.audience, goals: w.goals, brandVoice: w.brandVoice, platforms: w.platforms, weeklyPosts: w.weeklyPosts, timezone: w.timezone }} /></AuthShell>;
}
