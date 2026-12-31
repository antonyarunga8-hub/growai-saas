"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, useApi } from "@/lib/client";
import type { ReportData, ReportType } from "@/lib/reports";
import { Async, BusyButton, day, Empty, Field, humanize, money, num, PageHeader, Section, Table, useAction, useFeedback } from "../kit";
import { Chart, Stat } from "../charts";
import { RelationSelect } from "../record-form";
import { useMe } from "../shell";
import { Button } from "../ui/button";
import { Select } from "../ui/select";

interface Item { id: string; type: ReportType; title: string; createdAt: string }
export function ReportsView() {
  const me = useMe(), router = useRouter();
  const res = useApi<{ types: ReportType[]; items: Item[] }>("reports");
  const { busy, run } = useAction();
  const [type, setType] = useState<ReportType>("weekly"), [days, setDays] = useState(""), [campaignId, setCampaign] = useState("");
  const create = () => run("go", async () => { const r = await api<Item>("reports", "POST", { type, ...(days && { days: Number(days) }), ...(type === "campaign" && { campaignId }) }); router.push(`/dashboard/reports/${r.id}`); });
  return (
    <>
      <PageHeader title="Reports" description="A snapshot you can keep, compare, print or send. Schedule them in Automations." />
      <Async of={res}>{(d) => <>
        {me.permissions.write && <Section className="mb-6"><div className="flex flex-wrap items-end gap-3"><Field label="Report">{(id) => <Select id={id} className="w-44" value={type} onChange={(e) => setType(e.target.value as ReportType)}>{d.types.map((t) => <option key={t} value={t} disabled={t === "agency" && me.plan !== "AGENCY"}>{humanize(t)}</option>)}</Select>}</Field><Field label="Period">{(id) => <Select id={id} className="w-44" value={days} onChange={(e) => setDays(e.target.value)}><option value="">Usual for this report</option><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></Select>}</Field>{type === "campaign" && <Field label="Campaign" className="w-56">{(id) => <RelationSelect id={id} resource="campaigns" label="name" value={campaignId} onChange={setCampaign} />}</Field>}<BusyButton busy={busy === "go"} disabled={type === "campaign" && !campaignId} onClick={create}>Create report</BusyButton></div></Section>}
        {d.items.length ? <Table label="Saved reports" head={["Report", "Type", "Created"]}>{d.items.map((r) => <tr key={r.id} className="hover:bg-zinc-800/40"><td><Link href={`/dashboard/reports/${r.id}`} className="font-medium text-zinc-50 hover:underline">{r.title}</Link></td><td>{humanize(r.type)}</td><td className="whitespace-nowrap">{day(r.createdAt)}</td></tr>)}</Table> : <Empty title="No reports yet">Create one above. It is saved with the figures as they stood at that moment.</Empty>}
      </>}</Async>
    </>
  );
}
export function ReportView({ id }: { id: string }) {
  const me = useMe(), router = useRouter();
  const res = useApi<Item & { data: ReportData }>(`reports/${id}`);
  const { run } = useAction(); const { confirm } = useFeedback();
  return <Async of={res}>{(r) => { const c = r.data.currency; const show = (v: number | null, u?: string) => v === null ? "—" : u === "money" ? money(v, c) : u === "percent" ? `${v}%` : num(v); return (
    <article>
      <p className="no-print mb-3 text-sm"><Link href="/dashboard/reports" className="text-violet-400 hover:underline">Reports</Link></p>
      <PageHeader title={r.title} description={me.workspace.name}><a href={`/api/v1/reports/${id}?format=csv`} download className="inline-flex h-10 items-center rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 hover:bg-zinc-800">Download CSV</a><Button variant="outline" onClick={() => window.print()}>Print or save as PDF</Button>{me.permissions.write && <Button variant="ghost" onClick={async () => { if (await confirm({ title: "Delete this report?", body: "The saved snapshot cannot be recovered.", action: "Delete" })) await run("delete", async () => { await api(`reports/${id}`, "DELETE"); router.push("/dashboard/reports"); }); }}>Delete</Button>}</PageHeader>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{r.data.metrics.map((m) => <Stat key={m.label} label={m.label} value={show(m.value, m.unit)} note={m.previous != null ? `${show(m.previous, m.unit)} in the previous period` : undefined} />)}</div>
      {r.data.chart && r.data.chart.points.length > 1 && <Section className="mb-6"><Chart title={r.data.chart.title} kind="columns" points={r.data.chart.points} /></Section>}
      <div className="space-y-6">{r.data.tables.map((t) => <section key={t.title}><h2 className="mb-3 text-lg font-semibold text-zinc-50">{t.title}</h2>{t.rows.length ? <Table label={t.title} head={t.columns}>{t.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className={typeof cell === "number" ? "tabular-nums" : ""}>{cell === null || cell === "" ? "—" : typeof cell === "number" ? cell.toLocaleString() : cell}</td>)}</tr>)}</Table> : <p className="text-sm text-zinc-400">Nothing recorded in this period.</p>}</section>)}
        {r.data.recommendations.length > 0 && <Section title="Suggested next steps"><ul className="space-y-3 text-sm">{r.data.recommendations.map((x) => <li key={x.title}><p className="font-medium text-zinc-100">{x.title}</p><p className="text-zinc-400">{x.because} Judge it by: {x.measureBy}.</p></li>)}</ul></Section>}</div>
    </article>); }}</Async>;
}
