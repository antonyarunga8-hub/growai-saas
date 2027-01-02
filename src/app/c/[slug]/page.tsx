import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ACTIVE_WORKSPACE } from "@/lib/context";
import { LeadForm, TrackedLink, TrackView } from "@/components/public-forms";

type Props = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => { const p = await prisma.landingPage.findUnique({ where: { slug, workspace: ACTIVE_WORKSPACE }, include: { workspace: { select: { name: true } } } }); return p?.published ? p : null; });
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: { absolute: p.headline }, description: p.body.slice(0, 160) || p.headline, openGraph: { title: p.headline, siteName: p.workspace.name, images: [] }, twitter: { card: "summary", images: [] } } : { title: "Page not found" };
}
export default async function CampaignPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const button = { background: "#6d28d9", color: "#ffffff" };
  return (
    <main className="mx-auto max-w-2xl px-5 py-16 sm:py-24">
      <TrackView surface="landing" slug={p.slug} />
      <h1 className="text-4xl font-semibold leading-tight text-zinc-50 sm:text-5xl">{p.headline}</h1>
      {p.body && <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-zinc-300">{p.body}</p>}
      {p.ctaUrl && <TrackedLink surface="landing" slug={p.slug} id="cta" href={p.ctaUrl} style={button} className="mt-8 inline-block rounded-lg px-6 py-3 font-semibold">{p.ctaLabel || "Find out more"}</TrackedLink>}
      {p.leadCapture && <section className="mt-12 max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-6"><LeadForm surface="landing" slug={p.slug} extra={{ type: "lead" }} label={(!p.ctaUrl && p.ctaLabel) || "Send"} thanks={`Thank you. ${p.workspace.name} has your details.`} owner={p.workspace.name} button={button} colors={{ surface: "", border: "rgb(var(--z-700))", muted: "rgb(var(--z-400))", text: "rgb(var(--z-100))" }} /></section>}
    </main>
  );
}
