import { notFound } from "next/navigation";
import { publicTools } from "@/lib/ai/tools";
import { ToolView } from "@/components/views/studio";
type Props = { params: Promise<{ tool: string }> };
const find = async (p: Props["params"]) => { const { tool } = await p; return publicTools().find((t) => t.key === tool); };
export const generateMetadata = async ({ params }: Props) => ({ title: (await find(params))?.label });
export default async function Page({ params }: Props) {
  const tool = await find(params);
  if (!tool) notFound();
  return <ToolView key={tool.key} tool={tool} />;
}
