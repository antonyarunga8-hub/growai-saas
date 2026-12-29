"use client";
import { useState, type FormEvent } from "react";
import { api, useApi } from "@/lib/client";
import { ADMIN_TABS as TABS } from "@/lib/tabs";
import { Async, BusyButton, day, Empty, Field, humanize, Modal, Note, num, PageHeader, Pager, relative, Section, Status, Table, Tabs, Toggle, useAction } from "../kit";
import { Chart, Stat } from "../charts";
import { useMe } from "../shell";
import { Messages, type Ticket } from "./support";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";

export function AdminView({ tab }: { tab: string }) {
  const superAdmin = useMe().user.platformRole === "SUPER_ADMIN";
  const Body = { overview: Overview, users: Users, operations: Operations, support: SupportQueue, audit: Audit }[tab]!;
  return <><PageHeader title="Admin console" description={superAdmin ? undefined : "You have support access. Changes need a super admin."} /><Tabs label="Admin" items={Object.entries(TABS).filter(([k]) => superAdmin || k !== "audit").map(([k, label]) => ({ label, href: `/dashboard/admin/${k}`, active: k === tab }))} />{tab === "audit" && !superAdmin ? <Empty title="Super admins only" /> : <Body />}</>;
}
interface OverviewData {
  users: number; signups: number; workspaces: number; tickets: number; failedPosts: number; plans: { plan: string; _count: number }[]; accounts: { platform: string; status: string; _count: number }[];
  ai: { runs: number; costUsd: number; unpricedRuns: number; promptTokens: number; completionTokens: number; byFeature: { feature: string; status: string; runs: number; costUsd: number; avgLatencyMs: number | null }[]; daily: { day: string; costUsd: number; runs: number }[] };
  database: { latencyMs: number; sizeMb: number; connections: number }; jobs: { byStatus: { status: string; _count: number }[]; waitingSince: string | null; schedulerSeenAt: string | null; dead: { id: string; type: string; lastError: string | null; attempts: number; finishedAt: string | null }[] }; integrations: { name: string; configured: boolean }[];
}
const usd = (n: number) => `$${n.toFixed(n < 1 ? 4 : 2)}`;
const LATE = 5 * 60_000;
function Overview() {
  const res = useApi<OverviewData>("admin/overview");
  const [now] = useState(() => Date.now());
  return <Async of={res}>{(d) => { const seen = d.jobs.schedulerSeenAt; return <div className="space-y-5">
    {!seen || now - new Date(seen).getTime() > LATE ? <Note tone="error">The scheduler {seen ? `was last seen ${relative(seen)}` : "has never run"}. Posts will not publish until the worker or cron is running.</Note> : null}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Users" value={num(d.users)} note={`${d.signups} joined in 30 days`} /><Stat label="Workspaces" value={num(d.workspaces)} /><Stat label="AI cost" value={usd(d.ai.costUsd)} note={`${num(d.ai.runs)} runs in 30 days`} /><Stat label="Failed posts" value={num(d.failedPosts)} note="Last 30 days" /></div>
    {d.ai.unpricedRuns > 0 && <Note tone="warn">{d.ai.unpricedRuns} AI runs have no cost because the model&apos;s price is not configured.</Note>}
    <div className="grid gap-5 lg:grid-cols-2">
      <Section>{d.ai.daily.length ? <Chart title="AI runs per day" kind="columns" points={d.ai.daily.map((x) => ({ label: x.day.slice(0, 10), value: x.runs }))} /> : <p className="text-sm text-zinc-400">No AI runs in the last 30 days.</p>}</Section>
      <Section title="Health"><dl className="grid grid-cols-2 gap-4 text-sm">{([["Database response", `${d.database.latencyMs} ms`], ["Database size", `${num(d.database.sizeMb)} MB`], ["Connections", num(d.database.connections)], ["Oldest waiting job", d.jobs.waitingSince ? relative(d.jobs.waitingSince) : "None"], ["Scheduler", seen ? relative(seen) : "Never"], ["Open tickets", num(d.tickets)], ...d.jobs.byStatus.map((j) => [`Jobs ${j.status}`, num(j._count)])]).map(([k, v]) => <div key={k}><dt className="text-xs text-zinc-500">{k}</dt><dd className="mt-0.5 text-zinc-100">{v}</dd></div>)}</dl></Section>
      <Section title="Subscriptions"><dl className="space-y-2 text-sm">{d.plans.map((p) => <div key={p.plan} className="flex justify-between"><dt className="text-zinc-400">{humanize(p.plan)}</dt><dd className="text-zinc-100">{p._count}</dd></div>)}</dl></Section>
      <Section title="Services on this server"><ul className="grid grid-cols-2 gap-2 text-sm">{d.integrations.map((i) => <li key={i.name} className="flex justify-between gap-2"><span className="text-zinc-300">{i.name}</span><span className={i.configured ? "text-emerald-300" : "text-zinc-500"}>{i.configured ? "Configured" : "Not set"}</span></li>)}</ul></Section>
    </div>
    {d.ai.byFeature.length > 0 && <Table label="AI usage by feature" head={["Feature", "Result", "Runs", "Cost", "Average time"]}>{d.ai.byFeature.map((f) => <tr key={f.feature + f.status}><td>{humanize(f.feature)}</td><td><Status value={f.status} /></td><td>{f.runs}</td><td>{usd(f.costUsd)}</td><td>{f.avgLatencyMs === null ? "—" : `${(f.avgLatencyMs / 1000).toFixed(1)} s`}</td></tr>)}</Table>}
    {d.accounts.length > 0 && <Table label="Connected accounts" head={["Platform", "Health", "Accounts"]}>{d.accounts.map((a) => <tr key={a.platform + a.status}><td>{a.platform}</td><td><Status value={a.status} /></td><td>{a._count}</td></tr>)}</Table>}
  </div>; }}</Async>;
}
interface AdminUser { id: string; name: string | null; email: string; plan: string; subscriptionStatus: string | null; platformRole: string; suspendedAt: string | null; createdAt: string; _count: { ownedWorkspaces: number; aiUsage: number } }
function Users() {
  const me = useMe(); const [q, setQ] = useState(""), [page, setPage] = useState(1), [editing, setEditing] = useState<AdminUser | null>(null);
  const res = useApi<{ items: AdminUser[]; total: number }>(`admin/users?${new URLSearchParams({ q, page: String(page), limit: "25" })}`);
  return <><Input type="search" aria-label="Search users" placeholder="Search name or email" className="mb-4 max-w-sm" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
    <Async of={res}>{(d) => <><Table label="Users" head={["Person", "Plan", "Access", "Joined", "Workspaces", "AI runs", null]}>{d.items.map((u) => <tr key={u.id}><td><span className="text-zinc-100">{u.name}</span><span className="block text-xs text-zinc-500">{u.email}</span></td><td>{humanize(u.plan)}{u.subscriptionStatus && <span className="block text-xs text-zinc-500">{humanize(u.subscriptionStatus)}</span>}</td><td>{u.suspendedAt ? <Status value="suspended" /> : humanize(u.platformRole)}</td><td className="whitespace-nowrap">{day(u.createdAt)}</td><td>{u._count.ownedWorkspaces}</td><td>{u._count.aiUsage}</td><td>{me.user.platformRole === "SUPER_ADMIN" && u.id !== me.user.id && <Button size="sm" variant="outline" onClick={() => setEditing(u)}>Change</Button>}</td></tr>)}</Table><Pager page={page} total={d.total} size={25} onPage={setPage} /></>}</Async>
    <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.email ?? ""}>{editing && <UserForm user={editing} onSaved={() => { setEditing(null); res.reload(); }} />}</Modal></>;
}
function UserForm({ user, onSaved }: { user: AdminUser; onSaved: () => void }) {
  const [plan, setPlan] = useState(user.plan), [role, setRole] = useState(user.platformRole), [suspended, setSuspended] = useState(Boolean(user.suspendedAt)), [reason, setReason] = useState(""); const { busy, run } = useAction();
  const submit = async (e: FormEvent) => { e.preventDefault(); if (await run("save", async () => { await api("admin/users", "PATCH", { id: user.id, reason, ...(plan !== user.plan && { plan }), ...(role !== user.platformRole && { platformRole: role }), ...(suspended !== Boolean(user.suspendedAt) && { suspended }) }); return true; }, "Saved and logged")) onSaved(); };
  return <form onSubmit={submit} className="space-y-4"><Field label="Plan" help="Only for accounts without a Stripe subscription.">{(id) => <Select id={id} value={plan} onChange={(e) => setPlan(e.target.value)}>{["FREE", "PRO", "AGENCY"].map((p) => <option key={p} value={p}>{humanize(p)}</option>)}</Select>}</Field><Field label="Platform access">{(id) => <Select id={id} value={role} onChange={(e) => setRole(e.target.value)}>{["USER", "SUPPORT", "SUPER_ADMIN"].map((p) => <option key={p} value={p}>{humanize(p)}</option>)}</Select>}</Field><Toggle label="Suspended" help="Signs them out everywhere and blocks sign-in." checked={suspended} onChange={setSuspended} /><Field label="Reason" required help="Recorded in the audit log.">{(id) => <Input id={id} required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field><BusyButton type="submit" busy={busy === "save"}>Save</BusyButton></form>;
}
interface OpsData { flags: { key: string; label: string; enabled: boolean }[]; announcements: { id: string; title: string; body: string; active: boolean; expiresAt: string | null }[]; tickets: Ticket[]; failedPosts: { id: string; platform: string; lastError: string | null; attempts: number; updatedAt: string }[] }
function Operations() {
  const superAdmin = useMe().user.platformRole === "SUPER_ADMIN"; const res = useApi<OpsData>("admin/operations"), overview = useApi<OverviewData>("admin/overview"); const { busy, run } = useAction();
  const [title, setTitle] = useState(""), [body, setBody] = useState(""), [days, setDays] = useState("7");
  const act = async (key: string, b: object, done?: string) => { const ok = await run(key, async () => { await api("admin/operations", "POST", b); return true; }, done); res.reload(); overview.reload(); return ok; };
  return <Async of={res}>{(d) => <div className="space-y-5">
    <Section title="Switches" description="Take effect immediately for everyone."><div className="space-y-3">{d.flags.map((f) => <Toggle key={f.key} label={f.label} checked={f.enabled} disabled={!superAdmin || busy === f.key} onChange={(enabled) => act(f.key, { action: "flag", key: f.key, enabled }, "Switched")} />)}</div></Section>
    <Section title="Announcements">{superAdmin && <form className="mb-4 space-y-3" onSubmit={async (e) => { e.preventDefault(); if (await act("announce", { action: "announce", title, body, days: Number(days) }, "Announced")) { setTitle(""); setBody(""); } }}><Input aria-label="Title" placeholder="Title" required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} /><Textarea aria-label="Message" placeholder="Message" required maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /><div className="flex gap-2"><Select aria-label="Show for" className="w-36" value={days} onChange={(e) => setDays(e.target.value)}><option value="1">For 1 day</option><option value="7">For 7 days</option><option value="30">For 30 days</option></Select><BusyButton type="submit" busy={busy === "announce"}>Announce</BusyButton></div></form>}<ul className="divide-y divide-zinc-800">{d.announcements.map((a) => <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="flex-1 text-zinc-200">{a.title}<span className="block text-zinc-500">{a.body}</span></span>{a.active && superAdmin && <Button size="sm" variant="ghost" onClick={() => act(a.id, { action: "end_announcement", id: a.id })}>End</Button>}</li>)}</ul></Section>
    <Section title="Jobs that gave up"><Async of={overview}>{(o) => o.jobs.dead.length ? <Table label="Failed jobs" head={["Job", "Error", "Tries", "When", null]}>{o.jobs.dead.map((j) => <tr key={j.id}><td>{humanize(j.type)}</td><td className="max-w-md break-words text-zinc-400">{j.lastError}</td><td>{j.attempts}</td><td className="whitespace-nowrap">{j.finishedAt && relative(j.finishedAt)}</td><td>{superAdmin && <BusyButton size="sm" variant="outline" busy={busy === j.id} onClick={() => act(j.id, { action: "retry_job", id: j.id }, "Queued again")}>Retry</BusyButton>}</td></tr>)}</Table> : <p className="text-sm text-zinc-400">None.</p>}</Async></Section>
    <Section title="Publishing failures">{d.failedPosts.length ? <Table label="Publishing failures" head={["Platform", "Error", "Tries", "When"]}>{d.failedPosts.map((p) => <tr key={p.id}><td>{p.platform}</td><td className="max-w-md text-zinc-400">{p.lastError}</td><td>{p.attempts}</td><td className="whitespace-nowrap">{relative(p.updatedAt)}</td></tr>)}</Table> : <p className="text-sm text-zinc-400">None.</p>}</Section>
  </div>}</Async>;
}
function SupportQueue() {
  const res = useApi<OpsData>("admin/operations"); const { busy, run } = useAction(); const [reply, setReply] = useState<Record<string, string>>({});
  const send = async (t: Ticket, close: boolean) => { if (await run(t.id, async () => { await api("admin/operations", "POST", { action: "reply", ticketId: t.id, message: reply[t.id], close }); return true; }, "Reply sent")) { setReply({ ...reply, [t.id]: "" }); res.reload(); } };
  return <Async of={res}>{(d) => d.tickets.length ? <ul className="max-w-3xl space-y-3">{d.tickets.map((t) => <li key={t.id}><details className="rounded-xl border border-zinc-800 bg-zinc-900 p-4"><summary className="cursor-pointer"><span className="mr-2 font-medium text-zinc-100">{t.subject}</span><Status value={t.status} /> {t.priority === "high" && <Status value="high" />}<span className="mt-1 block text-sm text-zinc-500">{t.user?.email}, {relative(t.updatedAt)}</span></summary><div className="mt-4 space-y-4"><Messages t={t} staffSide /><Textarea aria-label="Reply" value={reply[t.id] ?? ""} onChange={(e) => setReply({ ...reply, [t.id]: e.target.value })} /><div className="flex gap-2"><BusyButton size="sm" busy={busy === t.id} disabled={!reply[t.id]?.trim()} onClick={() => send(t, false)}>Reply</BusyButton><Button size="sm" variant="outline" disabled={!reply[t.id]?.trim()} onClick={() => send(t, true)}>Reply and close</Button></div></div></details></li>)}</ul> : <Empty title="No open tickets" />}</Async>;
}
function Audit() {
  const [category, setCategory] = useState(""), [page, setPage] = useState(1);
  const res = useApi<{ items: { id: string; createdAt: string; category: string; action: string; actor: string; meta: unknown }[]; total: number }>(`admin/audit?${new URLSearchParams({ category, page: String(page), limit: "50" })}`);
  return <><Select aria-label="Category" className="mb-4 w-auto" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}><option value="">All events</option>{["auth", "security", "admin", "billing", "data"].map((c) => <option key={c} value={c}>{humanize(c)}</option>)}</Select><Async of={res}>{(d) => <><Table label="Audit log" head={["When", "Who", "What", "Details"]}>{d.items.map((i) => <tr key={i.id}><td className="whitespace-nowrap">{new Date(i.createdAt).toLocaleString()}</td><td>{i.actor}</td><td className="whitespace-nowrap">{i.action}</td><td className="max-w-md break-all text-xs text-zinc-500">{i.meta ? JSON.stringify(i.meta) : ""}</td></tr>)}</Table><Pager page={page} total={d.total} size={50} onPage={setPage} /></>}</Async></>;
}
