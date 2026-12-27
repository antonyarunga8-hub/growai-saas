import { notFound } from "next/navigation";
import { CMS_MODULES } from "@/lib/resources/definitions";
import { ModulePage } from "@/components/module-page";

type Props = { params: Promise<{ module: string }> };
const find = async (p: Props["params"]) => { const { module } = await p; return CMS_MODULES.find((m) => m.key === module); };
export const generateMetadata = async ({ params }: Props) => ({ title: (await find(params))?.title });
export default async function Page({ params }: Props) {
  const def = await find(params);
  if (!def) notFound();
  return <ModulePage key={def.key} module={def} />;
}
