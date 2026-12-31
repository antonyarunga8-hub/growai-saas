import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ACTIVE_WORKSPACE } from "@/lib/context";
import { PLAN_LIMITS } from "@/lib/plans";
import { BioRender } from "@/components/bio-render";
import { TrackView } from "@/components/public-forms";

type Props = { params: Promise<{ username: string }> };
const load = cache(async (username: string) => {
  const p = await prisma.bioPage.findUnique({ where: { username, workspace: ACTIVE_WORKSPACE }, include: { links: { orderBy: { order: "asc" } }, workspace: { select: { id: true, currency: true, owner: { select: { plan: true } } } } } });
  return p?.published ? p : null;
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).username);
  if (!p) return { title: "Page not found" };
  const title = p.name || p.username, description = p.bio || `Links from ${title}`;
  return { title: { absolute: title }, description, openGraph: { title, description, ...(p.avatar && { images: [p.avatar] }) } };
}
export default async function BioPage({ params }: Props) {
  const p = await load((await params).username);
  if (!p) notFound();
  const products = p.showProducts ? await prisma.product.findMany({ where: { workspaceId: p.workspaceId, published: true }, orderBy: { createdAt: "asc" }, take: 50 }) : [];
  const price = (cents: number) => new Intl.NumberFormat("en", { style: "currency", currency: p.workspace.currency }).format(cents / 100);
  return <main><TrackView surface="bio" slug={p.username} /><BioRender data={{ username: p.username, name: p.name, bio: p.bio, avatar: p.avatar, theme: p.theme, accent: p.accent, leadCapture: p.leadCapture, leadPrompt: p.leadPrompt, links: p.links.map(({ id, title, url, emoji }) => ({ id, title, url, emoji })), branded: !PLAN_LIMITS[p.workspace.owner.plan].whiteLabel, products: products.map((x) => ({ id: x.id, name: x.name, description: x.description, price: price(x.priceCents), imageUrl: x.imageUrl, checkoutUrl: x.checkoutUrl })) }} /></main>;
}
