import { publicTools } from "@/lib/ai/tools";
import { HistoryView } from "@/components/views/studio";
export const metadata = { title: "Studio history" };
export default function Page() { return <HistoryView tools={publicTools()} />; }
