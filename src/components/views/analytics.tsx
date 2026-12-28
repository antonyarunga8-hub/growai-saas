"use client";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { api, useApi } from "@/lib/client";
import type { Overview } from "@/lib/analytics";
import { PLATFORMS } from "@/lib/platforms";
import { Async, BusyButton, Empty, Field, humanize, Modal, money, Note, num, PageHeader, Section, Table, Tabs, useAction, useFeedback } from "../kit";
import { Bars, Chart, Stat } from "../charts";
import { ResourceView } from "../resource-view";
import { Requires, useMe } from "../shell";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select } from "../ui/select";

const FIELDS = ["followers", "reach", "impressions", "engagements", "profileVisits", "watchMinutes"] as const;
const NAMES: Record<string, string> = { profileVisits: "Profile visits", watchMinutes: "Watch time (minutes)", retentionPct: "Retention %" };
const SOURCE: Record<string, string> = { api: "from the platform", manual: "entered by hand", csv: "imported" };

export function AnalyticsView() {
  const tab = useSearchParams().get("tab") === "objectives" ? "objectives" : "overview";
  const { permissions } = useMe();
  const [days, setDays] = useState("30"), [adding, setAdding] = useState(false);
  const res = useApi<Overview>(`analytics?days=${days}`);
  return (
    <Requires permission="read">
      <PageHeader title="Analytics" description="Counted from your own activity and connected accounts. Missing figures are shown as missing.">{tab === "overview" && <><Select aria-label="Period" className="w-auto" value={days} onChange={(e) => setDays(e.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option></Select>{permissions.write && <Button onClick={() => setAdding(true)}>Add numbers</Button>}</>}</PageHeader>
      <Tabs label="Analytics" items={[{ label: "Overview", href: "/dashboard/analytics", active: tab === "overview" }, { label: "Objectives", href: "/dashboard/analytics?tab=objectives", active: tab === "objectives" }]} />
      {tab === "objectives" ? <ResourceView resource="objectives" /> : <Async of={res}>{(o) => <Report o={o} onAdd={permissions.write ? () => setAdding(true) : undefined} />}</Async>}
      <Modal open={adding} onClose={() => setAdding(false)} title="Add audience numbers" description="Copy them from the platform's own insights page."><MetricForm onSaved={() => { setAdding(false); res.reload(); }} /></Modal>
    </Requires>
  );
}
function Report({ o, onAdd }: { o: Overview; onAdd?: () => void }) {
  const f = o.funnel;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Posts published" value={num(o.publishing.published)} delta={o.publishing.published - o.publishing.previous} /><Stat label="Page views" value={num(f.views)} note="Bio and campaign pages" /><Stat label="Leads" value={num(f.leads)} note={f.leadRate === null ? "No views yet" : `${f.leadRate}% of views`} /><Stat label="Revenue" value={money(o.revenue.cents, o.currency)} note={`${o.revenue.orders} paid orders`} /></div>
      {o.platforms.length ? <div className={`grid gap-4 ${o.platforms.length > 1 ? "md:grid-cols-2" : ""}`}>{o.platforms.map((p) => { const series = p.series.filter((s) => s.followers !== null); return (
        <Section key={p.platform} title={p.platform} description={`Figures ${p.sources.map((s) => SOURCE[s] ?? s).join(" and ")}`}>
          {series.length > 1 ? <Chart title="Followers" points={series.map((s) => ({ label: s.date, value: s.followers! }))} /> : <p className="text-sm text-zinc-400">{num(p.followers)} followers. Add another day to see a trend.</p>}
          <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">{([["Change", p.followersGained], ["Reach", p.reach], ["Engagements", p.engagements], ["Engagement rate", p.engagementRate === null ? null : `${p.engagementRate}%`], ["Profile visits", p.profileVisits], ["Watch minutes", p.watchMinutes], ["Retention", p.retentionPct === null ? null : `${p.retentionPct}%`]] as const).filter(([, v]) => v !== null).map(([k, v]) => <div key={k}><dt className="text-xs text-zinc-500">{k}</dt><dd className="mt-0.5 text-zinc-100">{typeof v === "number" ? num(v) : v}</dd></div>)}</dl>
          {p.forecast ? <p className="mt-4 border-t border-zinc-800 pt-3 text-sm text-zinc-400"><strong className="font-medium text-zinc-200">Estimate:</strong> {num(p.forecast.low)} to {num(p.forecast.high)} followers in {p.forecast.horizonDays} days if the current trend holds. On past data this method was off by {p.forecast.backtestErrorPct}% on average.</p> : <p className="mt-4 border-t border-zinc-800 pt-3 text-sm text-zinc-500">No forecast: it needs 14 days of history with a trend that beats guessing.</p>}
        </Section>); })}</div>
        : <Empty title="No audience numbers yet" action={onAdd && <Button onClick={onAdd}>Add numbers</Button>}>Connect an account to collect them daily, or enter them by hand from the platform&apos;s insights page.</Empty>}
      <div className="grid gap-4 md:grid-cols-2">
        <Section><Chart title="Posts per week" kind="columns" points={o.publishing.weeks.map((w) => ({ label: w.week, value: w.published }))} target={{ label: "Target", value: o.publishing.weeklyTarget }} /></Section>
        <Section title="From view to order">{f.views ? <Bars title="Bio and campaign pages" rows={[{ label: "Views", value: f.views }, { label: "Clicks", value: f.clicks, note: `${f.clickRate}%` }, { label: "Leads", value: f.leads, note: `${f.leadRate}%` }, { label: "Orders", value: f.orders }]} /> : <p className="text-sm text-zinc-400">Views, clicks, leads and orders appear once people visit your public pages.</p>}</Section>
        {o.content.byTime.length > 0 && <Section><Bars title="Average engagements by posting time" rows={o.content.byTime.slice(0, 6).map((t) => ({ label: t.label, value: t.avgEngagements, note: `${t.posts} ${t.posts === 1 ? "post" : "posts"}` }))} />{o.content.measuredPosts < 10 && <p className="mt-4 text-xs text-zinc-500">Based on {o.content.measuredPosts} posts. Treat it as a hint until you have at least 10.</p>}</Section>}
        {o.content.byFormat.length > 0 && <Section><Bars title="Average engagements by format" rows={o.content.byFormat.slice(0, 6).map((t) => ({ label: humanize(t.label), value: t.avgEngagements, note: `${t.posts} posts` }))} /></Section>}
        {o.revenue.bySource.length > 0 && <Section><Bars title="Revenue by source" format={(v) => money(v, o.currency)} rows={o.revenue.bySource.map((r) => ({ label: humanize(r.source), value: r.cents }))} /></Section>}
      </div>
      {o.content.top.length > 0 ? <section><h2 className="mb-3 text-lg font-semibold text-zinc-50">Best-performing posts</h2><Table label="Best-performing posts" head={["Post", "Platform", "Reach", "Engagements"]}>{o.content.top.map((p) => <tr key={p.id}><td className="max-w-md text-zinc-100"><a href={`/dashboard/calendar?post=${p.id}`} className="line-clamp-1 hover:underline">{p.title}</a></td><td>{p.platform}</td><td className="tabular-nums">{num(p.reach)}</td><td className="tabular-nums">{num(p.engagements)}</td></tr>)}</Table></section> : o.publishing.published > 0 && <Note>Open a published post in the calendar and add its results to see what performs best.</Note>}
    </div>
  );
}
function MetricForm({ onSaved }: { onSaved: () => void }) {
  const { workspace } = useMe();
  const { toast } = useFeedback();
  const { busy, run } = useAction();
  const [v, setV] = useState<Record<string, string>>({ platform: workspace.platforms[0] ?? "Instagram", date: new Date().toISOString().slice(0, 10) });
  const submit = (source: "manual" | "csv", rows: object[]) => run(source, async () => { const r = await api<{ saved: number; skipped: number }>("analytics", "POST", { source, rows }); toast(`${r.saved} saved${r.skipped ? `, ${r.skipped} kept from the platform` : ""}`); onSaved(); });
  const csv = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    const [head = "", ...lines] = (await file.text()).replace(/^\uFEFF/, "").trim().split(/\r?\n/);
    const columns = head.split(",").map((h) => h.trim().replace(/"/g, ""));
    if (!columns.includes("date")) { toast("The file needs a header row with a 'date' column", "error"); return; }
    void submit("csv", lines.filter(Boolean).map((line) => Object.fromEntries(line.split(",").flatMap((cell, i) => { const value = cell.trim().replace(/"/g, ""), key = columns[i]; return !value || !["platform", "date", "retentionPct", ...FIELDS].includes(key) ? [] : [[key, ["platform", "date"].includes(key) ? value : Number(value)]]; }))).map((r) => ({ platform: v.platform, ...r })));
  };
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void submit("manual", [{ platform: v.platform, date: v.date, ...Object.fromEntries([...FIELDS, "retentionPct"].filter((f) => v[f]).map((f) => [f, Number(v[f])])) }]); }} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Platform">{(id) => <Select id={id} value={v.platform} onChange={(e) => setV({ ...v, platform: e.target.value })}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</Select>}</Field><Field label="Date">{(id) => <Input id={id} type="date" required value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} />}</Field>
        {[...FIELDS, "retentionPct"].map((f) => <Field key={f} label={NAMES[f] ?? humanize(f)} help={f === "followers" ? "Your total on that day" : undefined}>{(id) => <Input id={id} type="number" min={0} step={f === "retentionPct" ? "0.1" : 1} value={v[f] ?? ""} onChange={(e) => setV({ ...v, [f]: e.target.value })} />}</Field>)}</div>
      <BusyButton type="submit" busy={busy === "manual"} disabled={![...FIELDS, "retentionPct"].some((f) => v[f])}>Save numbers</BusyButton>
      <div className="border-t border-zinc-800 pt-4 text-sm text-zinc-400"><label className="cursor-pointer text-violet-400 hover:underline">Import a CSV file instead<input type="file" accept=".csv,text/csv" className="sr-only" onChange={csv} /></label><p className="mt-1 text-xs">Columns: date (YYYY-MM-DD), platform, {FIELDS.join(", ")}.</p></div>
    </form>
  );
}
