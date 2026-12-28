"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { api, useApi } from "@/lib/client";
import { BIO_THEMES } from "@/lib/bio-themes";
import { BioRender, type BioData } from "../bio-render";
import { Async, BusyButton, copy, Field, money, num, PageHeader, Section, Toggle, useAction, useFeedback } from "../kit";
import { Stat } from "../charts";
import { Requires, useMe } from "../shell";
import type { Row } from "../record-form";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

type Page = Omit<BioData, "products" | "branded"> & { published: boolean; showProducts: boolean };
interface Data { page: Page | null; clicks: Record<string, number>; last30Days: Record<string, number> }
export function BioView() {
  const res = useApi<Data>("bio");
  return <Requires permission="read"><Async of={res}>{(d) => <Editor key={d.page ? "saved" : "new"} data={d} onSaved={res.reload} />}</Async></Requires>;
}
function Editor({ data, onSaved }: { data: Data; onSaved: () => void }) {
  const me = useMe(); const { busy, run } = useAction(); const { toast } = useFeedback();
  const products = useApi<{ items: Row[] }>("r/products?published=true&limit=50");
  const [p, setP] = useState<Page>(() => { const d = data.page; return { username: d?.username ?? "", name: d?.name ?? me.user.name, bio: d?.bio ?? "", avatar: d?.avatar ?? "", theme: d?.theme ?? "midnight", accent: d?.accent ?? "#7c3aed", published: d?.published ?? true, leadCapture: d?.leadCapture ?? false, leadPrompt: d?.leadPrompt ?? "", showProducts: d?.showProducts ?? true, links: d?.links.map(({ id, title, url, emoji }) => ({ id, title, url, emoji })) ?? [{ title: "", url: "", emoji: "" }] }; });
  const set = (x: Partial<Page>) => setP((v) => ({ ...v, ...x }));
  const link = (i: number, x: object) => set({ links: p.links.map((l, j) => (j === i ? { ...l, ...x } : l)) });
  const swap = (i: number, j: number) => { const links = [...p.links]; [links[i], links[j]] = [links[j], links[i]]; set({ links }); };
  const save = async () => { const r = await run("save", () => api<Page>("bio", "PUT", { ...p, avatar: p.avatar || null, links: p.links.filter((l) => l.title || l.url).map((l) => ({ ...l, emoji: l.emoji || null })) }), p.published ? "Your page is live" : "Saved"); if (r) { set({ links: r.links.map(({ id, title, url, emoji }) => ({ id, title, url, emoji })) }); onSaved(); } };
  const url = `/u/${data.page?.username}`;
  const s = data.last30Days;
  return (
    <>
      <PageHeader title="Bio page" description="One link for your profile that turns visits into clicks, leads and orders.">{data.page?.published && <><Button variant="outline" onClick={() => copy(window.location.origin + url).then(() => toast("Link copied"))}>Copy link</Button><a href={url} target="_blank" className="inline-flex h-10 items-center rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 hover:bg-zinc-800">View page</a></>}{me.permissions.write && <BusyButton busy={busy === "save"} onClick={save}>Save</BusyButton>}</PageHeader>
      {data.page && <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{[["view", "Views"], ["click", "Clicks"], ["lead", "Leads"], ["order", "Order requests"]].map(([k, l]) => <Stat key={k} label={l} value={num(s[k] ?? 0)} note="Last 30 days" />)}</div>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <fieldset disabled={!me.permissions.write} className="min-w-0 space-y-4">
          <Section title="Profile"><div className="space-y-4">
            <Field label="Address" required help="Lowercase letters, numbers, - and _">{(id) => <div className="flex items-center gap-2"><span className="text-sm text-zinc-500">/u/</span><Input id={id} value={p.username} maxLength={30} onChange={(e) => set({ username: e.target.value.toLowerCase() })} /></div>}</Field>
            <Field label="Name">{(id) => <Input id={id} value={p.name ?? ""} maxLength={80} onChange={(e) => set({ name: e.target.value })} />}</Field><Field label="About">{(id) => <Textarea id={id} value={p.bio ?? ""} maxLength={300} onChange={(e) => set({ bio: e.target.value })} />}</Field>
            <Field label="Photo link" help="Upload a photo in Media, turn on its public link, and paste it here.">{(id) => <Input id={id} type="url" placeholder="https://" value={p.avatar ?? ""} onChange={(e) => set({ avatar: e.target.value })} />}</Field>
            <Toggle label="Published" help="Turn off to take the page down without losing it." checked={p.published} onChange={(published) => set({ published })} /></div></Section>
          <Section title="Links"><ul className="space-y-3">{p.links.map((l, i) => <li key={i} className="flex gap-2"><Input aria-label="Emoji" className="w-14 shrink-0 px-2 text-center" maxLength={8} value={l.emoji ?? ""} onChange={(e) => link(i, { emoji: e.target.value })} /><div className="min-w-0 flex-1 space-y-2"><Input aria-label="Title" placeholder="Title" value={l.title} onChange={(e) => link(i, { title: e.target.value })} /><Input aria-label="Link" type="url" placeholder="https://" value={l.url} onChange={(e) => link(i, { url: e.target.value })} />{l.id && <p className="text-xs text-zinc-500">{num(data.clicks[l.id] ?? 0)} clicks</p>}</div><div className="flex flex-col"><Button type="button" variant="ghost" size="sm" className="px-2" aria-label="Move up" disabled={i === 0} onClick={() => swap(i, i - 1)}><ArrowUp size={14} /></Button><Button type="button" variant="ghost" size="sm" className="px-2" aria-label="Move down" disabled={i === p.links.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown size={14} /></Button></div><Button type="button" variant="ghost" size="icon" aria-label={`Remove ${l.title || "link"}`} onClick={() => set({ links: p.links.filter((_, j) => j !== i) })}><Trash2 size={15} /></Button></li>)}</ul><Button type="button" variant="secondary" size="sm" className="mt-4" onClick={() => set({ links: [...p.links, { title: "", url: "", emoji: "" }] })}><Plus size={14} />Add link</Button></Section>
          <Section title="Look"><div className="flex flex-wrap items-end gap-4"><fieldset><legend className="mb-1.5 text-sm font-medium text-zinc-300">Theme</legend><div className="flex gap-2">{Object.entries(BIO_THEMES).map(([k, t]) => <button type="button" key={k} aria-pressed={p.theme === k} onClick={() => set({ theme: k })} style={{ background: t.background, color: t.text, borderColor: p.theme === k ? p.accent : t.border }} className="rounded-lg border-2 px-3 py-2 text-sm">{t.label}</button>)}</div></fieldset><Field label="Accent">{(id) => <input id={id} type="color" value={p.accent} onChange={(e) => set({ accent: e.target.value })} className="h-10 w-16 rounded-lg border border-zinc-700 bg-transparent" />}</Field></div></Section>
          <Section title="Earn"><div className="space-y-4"><Toggle label="Collect leads" help="Adds a short form. New people appear in Sales with their consent recorded." checked={p.leadCapture} onChange={(leadCapture) => set({ leadCapture })} />{p.leadCapture && <Field label="Form heading">{(id) => <Input id={id} value={p.leadPrompt ?? ""} maxLength={140} placeholder="Get updates by email" onChange={(e) => set({ leadPrompt: e.target.value })} />}</Field>}<Toggle label="Show products" help="Lists products you marked to show on your bio page." checked={p.showProducts} onChange={(showProducts) => set({ showProducts })} /><p className="text-sm"><Link href="/dashboard/crm/sales?view=products-services" className="text-violet-400 hover:underline">Manage products and orders</Link></p></div></Section>
        </fieldset>
        <div className="lg:sticky lg:top-20"><p className="mb-2 text-sm text-zinc-400">Preview</p><div className="overflow-hidden rounded-xl border border-zinc-800"><BioRender preview data={{ ...p, branded: !me.limits.whiteLabel, products: p.showProducts ? (products.data?.items ?? []).map((x) => ({ id: x.id, name: String(x.name), description: x.description as string | null, price: money(Number(x.priceCents), me.workspace.currency), imageUrl: x.imageUrl as string | null, checkoutUrl: x.checkoutUrl as string | null })) : [] }} /></div></div>
      </div>
    </>
  );
}
