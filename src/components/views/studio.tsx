"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, useApi } from "@/lib/client";
import { Async, BusyButton, Empty, Field, Note, PageHeader, Pager, Section, Tabs, useAction } from "../kit";
import { GenerationCard, type Generation } from "../generation";
import { Requires, useMe } from "../shell";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";

export interface PublicTool { key: string; label: string; description: string; group: string; inputs: { name: string; label: string; type: "text" | "long" | "select"; options?: readonly string[]; required?: boolean; placeholder?: string }[] }
const GROUPS: [string, string][] = [["Write", "Words you can post today"], ["Plan", "Decide what to make"], ["Video", "Script it before you film it"], ["Refine", "Make a draft better"]];
const tabs = (active: "tools" | "history") => <Tabs label="Studio" items={[{ label: "Tools", href: "/dashboard/studio", active: active === "tools" }, { label: "History", href: "/dashboard/studio/history", active: active === "history" }]} />;
export const AiOff = () => useMe().services.ai ? null : <Note tone="warn" className="mb-6">AI generation is switched off on this server because no OpenAI key is configured. Everything else keeps working.</Note>;

export function StudioView({ tools }: { tools: PublicTool[] }) {
  return <Requires permission="read"><PageHeader title="Studio" description="Pick a job. GrowAI writes with your brand voice and the documents in Knowledge." />{tabs("tools")}<AiOff />
    <div className="space-y-8">{GROUPS.map(([g, note]) => <section key={g} aria-labelledby={`g-${g}`}><h2 id={`g-${g}`} className="mb-3 text-lg font-semibold text-zinc-50">{g} <span className="ml-1 font-sans text-sm font-normal tracking-normal text-zinc-400">{note}</span></h2><ul className="grid gap-px overflow-hidden rounded-xl border border-zinc-800 bg-zinc-800 sm:grid-cols-2 lg:grid-cols-3">{tools.filter((t) => t.group === g).map((t) => <li key={t.key} className="bg-zinc-900"><Link href={`/dashboard/studio/${t.key}`} className="block h-full p-4 hover:bg-zinc-800/60"><span className="font-medium text-zinc-100">{t.label}</span><span className="mt-1 block text-sm text-zinc-400">{t.description}</span></Link></li>)}</ul></section>)}</div></Requires>;
}
export function ToolView({ tool }: { tool: PublicTool }) {
  const me = useMe();
  const prefill = useSearchParams();
  const { busy, run } = useAction();
  const [input, setInput] = useState<Record<string, string>>(() => Object.fromEntries(tool.inputs.map((i) => [i.name, prefill.get(i.name) ?? (i.name === "topic" && tool.key === "ideas" ? me.workspace.niche ?? "" : i.name === "platform" ? me.workspace.platforms[0] ?? "" : "")])));
  const [results, setResults] = useState<Generation[]>([]);
  const generate = async (values = input) => { const r = await run("go", () => api<Generation>(`ai/${tool.key}`, "POST", values)); if (r) setResults((x) => [r, ...x]); };
  return (
    <Requires permission="write">
      <p className="mb-3 text-sm"><Link href="/dashboard/studio" className="text-violet-400 hover:underline">Studio</Link></p>
      <PageHeader title={tool.label} description={tool.description} /><AiOff />
      <div className="grid items-start gap-5 lg:grid-cols-5">
        <Section className="lg:sticky lg:top-20 lg:col-span-2"><form onSubmit={(e: FormEvent) => { e.preventDefault(); void generate(); }} className="space-y-4">
          {tool.inputs.map((i) => <Field key={i.name} label={i.label} required={i.required}>{(id) => { const p = { id, required: i.required, value: input[i.name] ?? "", onChange: (e: { target: { value: string } }) => setInput((x) => ({ ...x, [i.name]: e.target.value })), placeholder: i.placeholder };
            return i.type === "select" ? <Select {...p}><option value="">Any</option>{i.options!.map((o) => <option key={o}>{o}</option>)}</Select> : i.type === "long" ? <Textarea {...p} rows={7} maxLength={12000} /> : <Input {...p} maxLength={400} />; }}</Field>)}
          <BusyButton type="submit" className="w-full" busy={busy === "go"} disabled={!me.services.ai}>{busy === "go" ? "Writing…" : "Generate"}</BusyButton>
          <p className="text-xs text-zinc-500">AI can be wrong. Check facts and make it sound like you before you publish.</p>
        </form></Section>
        <div className="space-y-4 lg:col-span-3" aria-live="polite">{results.length ? results.map((g) => <GenerationCard key={g.id} item={g} busy={busy === "go"} onRegenerate={() => generate(g.input)} onChange={(n) => setResults((x) => x.map((y) => (y.id === n.id ? n : y)))} onDelete={() => setResults((x) => x.filter((y) => y.id !== g.id))} />) : <Empty title="Your result appears here">Every result is saved to History, where you can edit, reuse or favourite it.</Empty>}</div>
      </div>
    </Requires>
  );
}
export function HistoryView({ tools }: { tools: PublicTool[] }) {
  const [q, setQ] = useState(""), [tool, setTool] = useState(""), [favorite, setFavorite] = useState(false), [page, setPage] = useState(1);
  const res = useApi<{ items: Generation[]; total: number }>(`generations?${new URLSearchParams({ q, tool, favorite: String(favorite), page: String(page), limit: "10" })}`);
  return <Requires permission="read"><PageHeader title="Studio" description="Everything your workspace has generated." />{tabs("history")}
    <div className="mb-4 flex flex-wrap items-center gap-2"><Input type="search" aria-label="Search history" placeholder="Search history" className="sm:max-w-xs" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /><Select aria-label="Tool" className="w-auto" value={tool} onChange={(e) => { setTool(e.target.value); setPage(1); }}><option value="">All tools</option>{tools.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</Select><label className="flex items-center gap-2 px-2 text-sm text-zinc-300"><input type="checkbox" className="accent-violet-600" checked={favorite} onChange={(e) => { setFavorite(e.target.checked); setPage(1); }} />Favourites only</label></div>
    <Async of={res}>{(d) => d.items.length ? <><div className="space-y-4">{d.items.map((g) => <GenerationCard key={g.id} item={g} onChange={res.reload} onDelete={res.reload} />)}</div><Pager page={page} total={d.total} size={10} onPage={setPage} /></> : <Empty title={q || tool || favorite ? "Nothing matches" : "No history yet"}>Results from the studio are kept here.</Empty>}</Async></Requires>;
}
