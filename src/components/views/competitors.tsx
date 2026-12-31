"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { api, useApi } from "@/lib/client";
import type { competitorInsights } from "@/lib/competitors";
import { Async, BusyButton, day, Field, Modal, Note, num, PageHeader, Section, Table, useAction } from "../kit";
import { ResourceView } from "../resource-view";
import { Requires, useMe } from "../shell";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

type Data = Awaited<ReturnType<typeof competitorInsights>> & { autoSync: boolean };
export function CompetitorsView() {
  const me = useMe();
  const res = useApi<Data>("competitors");
  const { busy, run } = useAction();
  const [recording, setRecording] = useState<{ id: string; name: string } | null>(null);
  return (
    <Requires permission="read">
      <PageHeader title="Competitors" description="Public figures only: YouTube's official data where available, or what you record yourself." />
      <Async of={res}>{(d) => <div className="mb-8 space-y-6">
        {d.competitors.length > 0 && <Table label="Competitor audiences" head={["Name", "Platform", "Followers", "Change", "Posts", "Updated", null]}>{d.competitors.map((c) => <tr key={c.id}><td className="font-medium text-zinc-100">{c.name}</td><td>{c.platform}</td><td className="tabular-nums">{num(c.latest?.followers)}</td><td className="whitespace-nowrap">{c.change === null ? "—" : `${c.change > 0 ? "+" : ""}${num(c.change)} since ${day(c.since, "UTC")}`}</td><td className="tabular-nums">{num(c.latest?.posts)}</td><td className="whitespace-nowrap">{c.latest ? `${day(c.latest.date, "UTC")}, ${c.latest.source === "manual" ? "by hand" : "public API"}` : "Never"}</td><td className="whitespace-nowrap">{me.permissions.write && (c.platform === "YouTube" && d.autoSync ? <BusyButton size="sm" variant="outline" busy={busy === c.id} onClick={() => run(c.id, () => api("competitors", "POST", { action: "sync", id: c.id }), "Update started. Refresh in a moment.")}>Update</BusyButton> : <Button size="sm" variant="outline" onClick={() => setRecording(c)}>Record figures</Button>)}</td></tr>)}</Table>}
        {d.gaps.length > 0 ? <Section title="Topics they cover and you have not" description="Counted from public video titles. Repeated by at least two titles, absent from your posts in the last 120 days."><ul className="divide-y divide-zinc-800">{d.gaps.map((g) => <li key={g.topic} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="font-medium text-zinc-100">{g.topic}</p><p className="text-sm text-zinc-400">{g.titles} titles, {num(g.avgViews)} views on average. For example: <a href={g.example.url} target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:underline">{g.example.title}</a></p></div><Link href={`/dashboard/studio/ideas?topic=${encodeURIComponent(g.topic)}`} className="text-sm text-violet-400 hover:underline">Get ideas</Link></li>)}</ul></Section> : d.competitors.length > 0 && <Note>{d.autoSync ? "Topic comparison appears once YouTube channels have synced." : "Topic comparison needs YouTube's public data, which is not set up on this server."}</Note>}
      </div>}</Async>
      <h2 className="mb-3 text-lg font-semibold text-zinc-50">Tracked accounts</h2><ResourceView resource="competitors" />
      <Modal open={Boolean(recording)} onClose={() => setRecording(null)} title={`Record figures for ${recording?.name ?? ""}`} description="Use the numbers shown on their public profile today.">{recording && <RecordFigures id={recording.id} onSaved={() => { setRecording(null); res.reload(); }} />}</Modal>
    </Requires>
  );
}
function RecordFigures({ id, onSaved }: { id: string; onSaved: () => void }) {
  const { busy, run } = useAction();
  const [v, setV] = useState({ followers: "", posts: "", views: "" });
  const submit = async (e: FormEvent) => { e.preventDefault(); if (await run("save", async () => { await api("competitors", "POST", { action: "record", id, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x).map(([k, x]) => [k, Number(x)])) }); return true; }, "Saved")) onSaved(); };
  return <form onSubmit={submit} className="space-y-4">{(["followers", "posts", "views"] as const).map((k) => <Field key={k} label={{ followers: "Followers", posts: "Posts", views: "Total views" }[k]} required={k === "followers"}>{(i) => <Input id={i} type="number" min={0} required={k === "followers"} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Field>)}<BusyButton type="submit" busy={busy === "save"}>Save</BusyButton></form>;
}
