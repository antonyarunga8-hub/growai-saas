import type { Metadata } from "next";
import { pageContext } from "@/lib/page-context";
import { mePayload } from "@/lib/me";
import { Shell, type Me } from "@/components/shell";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | GrowAI" }, robots: { index: false } };
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <Shell me={JSON.parse(JSON.stringify(await mePayload(await pageContext()))) as Me}>{children}</Shell>;
}
