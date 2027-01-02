import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ACTIVE_WORKSPACE } from "@/lib/context";

type Props = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => { const d = await prisma.knowledgeDoc.findUnique({ where: { slug, workspace: ACTIVE_WORKSPACE }, include: { workspace: { select: { name: true } } } }); return d?.published ? d : null; });
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).slug);
  return d ? { title: { absolute: `${d.title} | ${d.workspace.name}` }, description: d.body.slice(0, 160), openGraph: { title: d.title, siteName: d.workspace.name, images: [] }, twitter: { card: "summary", images: [] } } : { title: "Page not found" };
}
/** A help page a workspace chose to publish, with the others it published. */
export default async function HelpPage({ params }: Props) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const others = await prisma.knowledgeDoc.findMany({ where: { workspaceId: d.workspaceId, published: true, slug: { not: null }, id: { not: d.id } }, orderBy: [{ category: "asc" }, { title: "asc" }], take: 100, select: { slug: true, title: true, category: true } });
  return <main className="mx-auto max-w-2xl px-5 py-16"><p className="text-sm text-zinc-400">{[d.workspace.name, d.category].filter(Boolean).join(", ")}</p><h1 className="mt-2 text-4xl font-semibold leading-tight text-zinc-50">{d.title}</h1><p className="mt-2 text-sm text-zinc-500">Updated {d.updatedAt.toLocaleDateString("en", { dateStyle: "long", timeZone: "UTC" })}</p><div className="mt-8 whitespace-pre-line text-lg leading-relaxed text-zinc-300">{d.body}</div>
    {others.length > 0 && <nav aria-label="More help" className="mt-14 border-t border-zinc-800 pt-6"><h2 className="font-sans text-base font-semibold tracking-normal text-zinc-100">More from {d.workspace.name}</h2><ul className="mt-3 space-y-2">{others.map((o) => <li key={o.slug}><Link href={`/docs/${o.slug}`} className="text-violet-400 hover:underline">{o.title}</Link>{o.category && <span className="text-sm text-zinc-500"> {o.category}</span>}</li>)}</ul></nav>}</main>;
}
