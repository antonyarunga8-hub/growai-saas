import { notFound } from "next/navigation";
import { ADMIN_TABS } from "@/lib/tabs";
import { pageContext } from "@/lib/page-context";
import { AdminView } from "@/components/views/admin";
export const metadata = { title: "Admin" };
export default async function Page({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  const { user } = await pageContext();
  // Staff routes do not reveal that they exist; the API enforces the same rule independently.
  if (user.platformRole === "USER" || !Object.hasOwn(ADMIN_TABS, tab)) notFound();
  return <AdminView tab={tab} />;
}
