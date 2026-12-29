"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, useApi } from "@/lib/client";
import type { AgentAction, Capability, Role } from "@/lib/ai/team";
import { Async, BusyButton, Empty, Field, humanize, Modal, Note, PageHeader, Pager, relative, Section, Status, Table, Tabs, Toggle, useAction } from "../kit";
import { Requires, useMe } from "../shell";
import { Button } from "../ui/button";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";

interface Stats { assignments: number; inProgress: number; awaitingApproval: number; completed: number; failed: number; proposed: number; applied: number; declined: number; actionsFailed: number; aiRuns: number }
interface TeamRole extends Role { enabled: boolean; autonomy: "ask" | "drafts"; instructions: string; can: { type: string; label: string; consequential: boolean }[]; last30Days: Stats }
interface TaskRow { id: string; role: string; title: string; status: string; error: string | null; createdAt: string; counts: { proposed: number; done: number } }
interface Data { roles: TeamRole[]; items: TaskRow[]; total: number }
type Detail = Omit<TaskRow, "counts"> & { roleName: string; summary: string | null; findings: { finding: string; evidence: string; basis: "measured" | "estimate" }[] | null; actions: (AgentAction & { label: string; consequential: boolean })[]; requestedBy: string | null; reviewedBy: string | null; reviewNote: string | null; input: { assignment?: string }; children: { id: string; title: string; status: string }[]; parent: { id: string; title: string } | null };
const TABS = { team: "Team", review: "Waiting for you", history: "Assignments", settings: "Settings" };
const BUSY = ["queued", "working", "applying"];

export function TeamView() {
  const me = useMe(), router = useRouter(), q = useSearchParams();
  const tab = Object.hasOwn(TABS, q.get("tab") ?? "") ? q.get("tab")! : "team", task = q.get("task");
  const [page, setPage] = useState(1), [assigning, setAssigning] = useState<{ role: TeamRole; cap: Capability } | null>(null);
  const res = useApi<Data>(`team?${new URLSearchParams({ page: String(page), limit: "25", ...(tab === "review" && { status: "awaiting_approval" }) })}`); const { reload } = res;
  const working = res.data?.items.some((t) => BUSY.includes(t.status)) || res.data?.roles.some((r) => r.last30Days.inProgress > 0);
  useEffect(() => { if (!working) return; const t = setInterval(() => document.visibilityState === "visible" && reload(), 5000); return () => clearInterval(t); }, [working, reload]);
  const open = (o: { tab?: string; task?: string }) => router.replace(`/dashboard/team?${new URLSearchParams({ tab, ...o })}`, { scroll: false });
  return <Requires permission="read">
    <PageHeader title="AI marketing team" description="Eleven roles that prepare work for you. They propose; you decide what is carried out." />
    {!me.services.ai && <Note tone="warn" className="mb-5">AI is not set up on this server yet, so assignments cannot run.</Note>}
    <Tabs label="AI team views" items={Object.entries(TABS).map(([k, label]) => ({ label, active: k === tab, onClick: () => { setPage(1); open({ tab: k }); } }))} />
    <Async of={res}>{(d) => tab === "team" ? <ul className="grid gap-4 md:grid-cols-2">{d.roles.map((r) => <li key={r.key}><Section className="flex h-full flex-col" title={r.name} description={r.summary} action={!r.enabled && <Status value="paused" />}>
        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">{r.responsibilities.map((x) => <li key={x}>{x}</li>)}</ul>
        <details className="mt-3 text-sm text-zinc-400"><summary className="cursor-pointer">What it may propose</summary><ul className="mt-2 space-y-1">{r.can.map((c) => <li key={c.type}>{c.label}{c.consequential && ", needs an approver"}</li>)}</ul></details>
        <p className="mt-3 text-sm text-zinc-500">{r.last30Days.assignments ? `Last 30 days: ${r.last30Days.assignments} assignments, ${r.last30Days.applied} of ${r.last30Days.proposed} proposals carried out${r.last30Days.failed ? `, ${r.last30Days.failed} failed` : ""}.` : "No assignments in the last 30 days."}</p>
        {me.permissions.write && r.enabled && <div className="mt-4 flex flex-wrap gap-2">{r.capabilities.map((c) => <Button key={c.key} size="sm" variant="outline" onClick={() => setAssigning({ role: r, cap: c })}>{c.label}</Button>)}</div>}</Section></li>)}</ul>
      : tab === "settings" ? <div className="max-w-3xl space-y-4">{!me.permissions.manage && <Note>Only owners and admins can change these.</Note>}{d.roles.map((r) => <RoleSettings key={r.key} role={r} disabled={!me.permissions.manage} onSaved={reload} />)}</div>
      : d.items.length ? <><Table label="Assignments" head={["Assignment", "Role", "Given", "Status", "Carried out"]}>{d.items.map((t) => <tr key={t.id}><td><button className="text-left font-medium text-zinc-50 hover:underline" onClick={() => open({ task: t.id })}>{t.title}</button>{t.error && <p className="mt-1 max-w-sm text-xs text-red-400">{t.error}</p>}</td><td>{d.roles.find((r) => r.key === t.role)?.name}</td><td className="whitespace-nowrap">{relative(t.createdAt)}</td><td><Status value={t.status} /></td><td>{t.counts.done}</td></tr>)}</Table><Pager page={page} total={d.total} size={25} onPage={setPage} /></>
      : <Empty title={tab === "review" ? "Nothing is waiting for you" : "No assignments yet"} action={<Button variant="outline" onClick={() => open({ tab: "team" })}>See the team</Button>}>{tab === "review" ? "Finished work appears here with its proposals." : "Give a role something to do and follow it here."}</Empty>}</Async>
    <Modal open={Boolean(assigning)} onClose={() => setAssigning(null)} title={assigning?.cap.label ?? ""} description={assigning?.role.name}>{assigning && <AssignForm {...assigning} onDone={(id) => { setAssigning(null); reload(); open({ tab: "history", task: id }); }} />}</Modal>
    <Modal side open={Boolean(task)} onClose={() => router.replace(`/dashboard/team?tab=${tab}`, { scroll: false })} title="Assignment">{task && <TaskDetail key={task} id={task} onOpen={(id) => open({ task: id })} onChanged={reload} />}</Modal>
  </Requires>;
}
export function AssignForm({ role, cap, quarterId, week, onDone }: { role: Pick<Role, "key">; cap: Capability; quarterId?: string; week?: number; onDone: (id: string) => void }) {
  const plans = useApi<{ items: { id: string; name: string; status: string; currentWeek: number }[] }>(cap.scope ? "quarters" : null);
  const [text, setText] = useState(""), [plan, setPlan] = useState(quarterId ?? ""), [w, setW] = useState(week); const { busy, run } = useAction();
  const chosen = plans.data?.items.find((p) => p.id === plan) ?? plans.data?.items.find((p) => p.status === "active") ?? plans.data?.items[0];
  const at = w ?? Math.min(12, Math.max(0, chosen?.currentWeek ?? 0));
  const submit = async (e: FormEvent) => { e.preventDefault(); const t = await run("go", () => api<{ id: string }>("team", "POST", { role: role.key, capability: cap.key, ...(text.trim() && { assignment: text }), ...(cap.scope && chosen && { quarterId: chosen.id }), ...(cap.scope === "week" && { week: at }) }), "Assigned"); if (t) onDone(t.id); };
  return <form onSubmit={submit} className="space-y-4"><p className="text-sm text-zinc-300">{cap.description}</p>{cap.needs && <Note>{cap.needs}</Note>}
    {cap.scope && plans.data && (chosen ? <div className="grid gap-4 sm:grid-cols-2"><Field label="Plan">{(id) => <Select id={id} value={chosen.id} onChange={(e) => setPlan(e.target.value)}>{plans.data!.items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</Field>{cap.scope === "week" && <Field label="Week">{(id) => <Select id={id} value={at} onChange={(e) => setW(Number(e.target.value))}>{Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>Week {i + 1}</option>)}</Select>}</Field>}</div> : <Note tone="warn">This needs a 90-day plan. <Link href="/dashboard/plan" className="underline">Create one</Link></Note>)}
    <Field label="Details" help="What to focus on, avoid or include.">{(id) => <Textarea id={id} maxLength={2000} rows={4} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
    <p className="text-sm text-zinc-400">You will review the proposals before they are carried out, unless this role may save drafts by itself.</p><BusyButton type="submit" busy={busy === "go"} disabled={Boolean(cap.scope && !chosen)}>Assign</BusyButton></form>;
}
function RoleSettings({ role: r, disabled, onSaved }: { role: TeamRole; disabled: boolean; onSaved: () => void }) {
  const [text, setText] = useState(r.instructions); const { busy, run } = useAction();
  const save = async (x: object) => { await run("s", () => api("team/settings", "PUT", { role: r.key, ...x }), "Saved"); onSaved(); };
  return <Section title={r.name}><div className="space-y-4"><Toggle label="On" checked={r.enabled} disabled={disabled} onChange={(enabled) => save({ enabled })} /><Toggle label="Save drafts and tasks without asking" help="Replies, schedules, campaigns, budgets and objectives always wait for approval." checked={r.autonomy === "drafts"} disabled={disabled} onChange={(v) => save({ autonomy: v ? "drafts" : "ask" })} />
    <Field label="Standing instructions">{(id) => <Textarea id={id} maxLength={3000} disabled={disabled} value={text} onChange={(e) => setText(e.target.value)} />}</Field>{!disabled && text !== r.instructions && <BusyButton size="sm" busy={busy === "s"} onClick={() => save({ instructions: text })}>Save instructions</BusyButton>}</div></Section>;
}
const show = (v: unknown) => Array.isArray(v) ? v.join(", ") : String(v);
function TaskDetail({ id, onOpen, onChanged }: { id: string; onOpen: (id: string) => void; onChanged: () => void }) {
  const me = useMe(), res = useApi<Detail>(`team/${id}`), { reload } = res, { busy, run } = useAction();
  const [off, setOff] = useState<string[]>([]), [note, setNote] = useState("");
  const waiting = res.data && BUSY.includes(res.data.status);
  useEffect(() => { if (!waiting) return; const t = setInterval(reload, 3000); return () => clearInterval(t); }, [waiting, reload]);
  return <Async of={res}>{(t) => {
    const mayDo = (a: Detail["actions"][number]) => (a.consequential ? me.permissions.approve : me.permissions.write);
    const proposed = t.actions.filter((a) => a.status === "proposed"), chosen = proposed.filter((a) => mayDo(a) && !off.includes(a.id));
    const decide = async (approve: string[]) => { if (await run(approve.length ? "yes" : "no", () => api(`team/${id}`, "POST", { action: "review", approve, ...(note && { note }) }))) { reload(); onChanged(); } };
    return <div className="space-y-6">
      <div><div className="flex flex-wrap items-center gap-2"><h3 className="font-sans text-base font-semibold tracking-normal text-zinc-50">{t.title}</h3><Status value={t.status} /></div><p className="mt-1 text-sm text-zinc-400">{t.roleName}, given {relative(t.createdAt)}{t.requestedBy && ` by ${t.requestedBy}`}{t.reviewedBy && `, reviewed by ${t.reviewedBy}`}</p>{t.parent && <button className="mt-1 text-sm text-violet-400 hover:underline" onClick={() => onOpen(t.parent!.id)}>From: {t.parent.title}</button>}{t.input.assignment && <p className="mt-3 whitespace-pre-line text-sm text-zinc-300">{t.input.assignment}</p>}</div>
      {waiting && <Note>{t.status === "applying" ? "Carrying out what you approved." : "Working on it. You can leave this page."}</Note>}
      {t.error && <Note tone="error" action={t.status === "failed" && me.permissions.write && <BusyButton size="sm" variant="outline" busy={busy === "retry"} onClick={async () => { const n = await run("retry", () => api<{ id: string }>(`team/${id}`, "POST", { action: "retry" })); if (n) { onChanged(); onOpen(n.id); } }}>Try again</BusyButton>}>{t.error}</Note>}
      {t.summary && <p className="whitespace-pre-line text-sm text-zinc-200">{t.summary}</p>}
      {t.findings && t.findings.length > 0 && <div><h4 className="mb-2 font-sans text-sm font-semibold tracking-normal text-zinc-100">Findings</h4><ul className="space-y-3">{t.findings.map((f, i) => <li key={i} className="text-sm"><p className="text-zinc-200">{f.finding}</p><p className="text-zinc-400">{f.basis === "measured" ? "Measured" : "Estimate"}: {f.evidence}</p></li>)}</ul></div>}
      {t.actions.length > 0 && <div><h4 className="mb-2 font-sans text-sm font-semibold tracking-normal text-zinc-100">Proposals</h4><ul className="space-y-3">{t.actions.map((a) => <li key={a.id} className="rounded-lg border border-zinc-800 p-3 text-sm">
        <div className="flex items-start gap-3">{a.status === "proposed" && t.status === "awaiting_approval" && <input type="checkbox" className="mt-1 h-4 w-4 accent-violet-600" aria-label={`Approve: ${a.label}`} disabled={!mayDo(a)} checked={mayDo(a) && !off.includes(a.id)} onChange={() => setOff((o) => o.includes(a.id) ? o.filter((x) => x !== a.id) : [...o, a.id])} />}<div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-2 font-medium text-zinc-100">{a.label}<Status value={a.status} /></p>
          <dl className="mt-2 space-y-1.5">{Object.entries(a.input).filter(([k, v]) => v !== null && v !== "" && !k.endsWith("Id")).map(([k, v]) => <div key={k}><dt className="text-xs text-zinc-500">{humanize(k.replace(/([A-Z])/g, " $1"))}</dt><dd className="whitespace-pre-line break-words text-zinc-300">{show(v)}</dd></div>)}</dl>
          {a.result && <p className="mt-2 text-emerald-300">{a.result}{a.href && <> <Link href={a.href} className="underline">Open</Link></>}</p>}{a.error && <p className="mt-2 text-red-400">{a.error}</p>}{a.status === "proposed" && !mayDo(a) && <p className="mt-2 text-amber-300">An owner, admin or other approver has to decide this one.</p>}</div></div></li>)}</ul></div>}
      {t.status === "awaiting_approval" && me.permissions.write && <div className="space-y-3 border-t border-zinc-800 pt-4"><Field label="Note">{(fid) => <Textarea id={fid} className="min-h-16" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field><p className="text-sm text-zinc-400">Proposals you leave unticked are declined.</p><div className="flex gap-2"><BusyButton busy={busy === "yes"} disabled={!chosen.length} onClick={() => decide(chosen.map((a) => a.id))}>Carry out {chosen.length} of {proposed.length}</BusyButton><BusyButton variant="outline" busy={busy === "no"} onClick={() => decide([])}>Decline all</BusyButton></div></div>}
      {t.reviewNote && <p className="text-sm text-zinc-400">Note: {t.reviewNote}</p>}
      {t.children.length > 0 && <div><h4 className="mb-2 font-sans text-sm font-semibold tracking-normal text-zinc-100">Passed on</h4><ul className="space-y-2">{t.children.map((c) => <li key={c.id} className="flex items-center gap-2 text-sm"><button className="text-violet-400 hover:underline" onClick={() => onOpen(c.id)}>{c.title}</button><Status value={c.status} /></li>)}</ul></div>}
    </div>; }}</Async>;
}
