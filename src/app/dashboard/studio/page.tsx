import { publicTools } from "@/lib/ai/tools";
import { StudioView } from "@/components/views/studio";
export const metadata = { title: "Studio" };
export default function Page() { return <StudioView tools={publicTools()} />; }
