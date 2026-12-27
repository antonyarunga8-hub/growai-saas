import { ReportView } from "@/components/views/reports";
export const metadata = { title: "Report" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <ReportView id={(await params).id} />; }
