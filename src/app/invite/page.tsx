import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { InviteForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/site";
export const metadata = { title: "Join a workspace", robots: { index: false }, referrer: "no-referrer" as const };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect(`/register?next=${encodeURIComponent(`/invite?token=${token}`)}`);
  return <AuthShell><InviteForm email={session.user.email ?? ""} /></AuthShell>;
}
