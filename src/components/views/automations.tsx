"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { api, useApi } from "@/lib/client";
import type { ACTION_LABELS, RECIPES, TRIGGERS, Trigger, WorkflowAction, WorkflowCondition } from "@/lib/automation/definitions";
import { ROLES } from "@/lib/ai/team";
import { CONTACT_STAGES } from "@/lib/resources/definitions";
import { Async, BusyButton, Empty, Field, humanize, Modal, Note, PageHeader, relative, Section, Status, Table, Toggle, useAction, useFeedback } from "../kit";
import { Requires, useMe } from "../shell";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";

interface Flow { id?: string; name: string; trigger: Trigger; conditions: WorkflowCondition[]; actions: WorkflowAction[]; enabled: boolean; requireApproval: boolean; _count?: { runs: number } }
interface Run { id: string; status: string; error: string | null; createdAt: string; log: unknown; workflow: { name: string } }
interface Data { webhooks: { id: string; name: string }[]; items: Flow[]; runs: Run[]; triggers: typeof TRIGGERS; actions: typeof ACTION_LABELS; operators: string[]; recipes: typeof RECIPES }
const BLANK: Record<WorkflowAction["type"], WorkflowAction> = { notify: { type: "notify", title: "" }, create_task: { type: "create_task", title: "", dueInDays: 2 }, email_team: { type: "email_team", subject: "", body: "" }, tag_contact: { type: "tag_contact", tag: "" }, generate_report: { type: "generate_report", report: "weekly" }, suggest_content: { type: "suggest_content" }, set_contact_stage: { type: "set_contact_stage", stage: "prospect" }, add_contact: { type: "add_contact", stage: "lead" }, wait: { type: "wait", days: 3 }, ask_team: { type: "ask_team", role: "director", capability: "direct_week" }, webhook: { type: "webhook", endpointId: "" } };
const SKILLS = ROLES.flatMap((r) => r.capabilities.map((c) => ({ value: `${r.key}:${c.key}`, label: `${r.name}: ${c.label}` })));

export function AutomationsView() {
  const me = useMe();
  const res = useApi<Data>("workflows");
  const { busy, run } = useAction(); const { confirm } = useFeedback();
  const [editing, setEditing] = useState<Flow | null>(null);
  const manage = me.permissions.manage;
  const act = async (key: string, work: () => Promise<unknown>, done?: string) => { await run(key, work, done); res.reload(); };
  return (
    <Requires permission="read">
      <PageHeader title="Automations" description="When something happens, do something about it. They run on the server, so nothing has to stay open.">{manage && <Button onClick={() => setEditing({ name: "", trigger: "lead.created", conditions: [], actions: [{ ...BLANK.notify }], enabled: true, requireApproval: false })}><Plus size={16} />New automation</Button>}</PageHeader>
      <Async of={res}>{(d) => { const unused = d.recipes.filter((r) => !d.items.some((i) => i.name === r.name)); return (
        <div className="space-y-6">
          {d.items.length ? <Section title="Your automations"><ul className="divide-y divide-zinc-800">{d.items.map((f) => <li key={f.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="font-medium text-zinc-100">{f.name}</p><p className="text-sm text-zinc-400">{d.triggers[f.trigger].label}: {f.actions.map((a) => d.actions[a.type].toLowerCase()).join(", ")}{f.requireApproval && ", after approval"}. {f._count?.runs ? `Ran ${f._count.runs} times.` : "Has not run yet."}</p></div>{manage ? <><Toggle label={f.enabled ? "On" : "Off"} checked={f.enabled} disabled={busy === f.id} onChange={(enabled) => act(f.id!, () => api(`workflows/${f.id}`, "PATCH", { enabled }))} /><Button size="sm" variant="outline" onClick={() => setEditing(f)}>Edit</Button><Button size="sm" variant="ghost" aria-label={`Delete ${f.name}`} onClick={async () => { if (await confirm({ title: `Delete ${f.name}?`, body: "Its run history is deleted too.", action: "Delete" })) await act("delete", () => api(`workflows/${f.id}`, "DELETE"), "Deleted"); }}><Trash2 size={14} /></Button></> : <Status value={f.enabled ? "active" : "paused"} />}</li>)}</ul></Section> : <Empty title="No automations yet">Start from one of the ready-made ones below, or build your own.</Empty>}
          {manage && unused.length > 0 && <Section title="Ready-made"><ul className="grid gap-3 sm:grid-cols-2">{unused.map((r) => <li key={r.name} className="flex items-center gap-3 rounded-lg border border-zinc-800 p-4"><div className="flex-1"><p className="font-medium text-zinc-100">{r.name}</p><p className="text-sm text-zinc-400">{d.triggers[r.trigger].label}</p></div><BusyButton size="sm" variant="outline" busy={busy === r.name} onClick={() => act(r.name, () => api("workflows", "POST", r), "Automation is on")}>Turn on</BusyButton></li>)}</ul></Section>}
          <section><h2 className="mb-3 text-lg font-semibold text-zinc-50">Recent runs</h2>{d.runs.length ? <Table label="Recent runs" head={["Automation", "Started", "Result", "Details", null]}>{d.runs.map((r) => <tr key={r.id}><td className="font-medium text-zinc-100">{r.workflow.name}</td><td className="whitespace-nowrap">{relative(r.createdAt)}</td><td><Status value={r.status} /></td><td className="max-w-sm text-zinc-400">{r.error ?? ""}</td><td className="whitespace-nowrap">{me.permissions.approve && r.status === "awaiting_approval" && <><Button size="sm" onClick={() => act(r.id, () => api(`workflow-runs/${r.id}`, "POST", { action: "approve" }), "Approved")}>Approve</Button> <Button size="sm" variant="ghost" onClick={() => act(r.id, () => api(`workflow-runs/${r.id}`, "POST", { action: "reject" }))}>Reject</Button></>}{me.permissions.approve && r.status === "failed" && <Button size="sm" variant="outline" onClick={() => act(r.id, () => api(`workflow-runs/${r.id}`, "POST", { action: "retry" }), "Trying again")}>Retry</Button>}</td></tr>)}</Table> : <p className="text-sm text-zinc-400">Runs are listed here with their result and any error.</p>}</section>
          <Modal side open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? "Edit automation" : "New automation"}>{editing && <FlowForm key={editing.id ?? "new"} flow={editing} data={d} onSaved={() => { setEditing(null); res.reload(); }} />}</Modal>
        </div>); }}</Async>
    </Requires>
  );
}
function FlowForm({ flow, data: d, onSaved }: { flow: Flow; data: Data; onSaved: () => void }) {
  const [f, setF] = useState(flow);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const fields: readonly string[] = d.triggers[f.trigger].fields;
  const set = (x: Partial<Flow>) => setF((v) => ({ ...v, ...x }));
  const action = (i: number, x: object) => set({ actions: f.actions.map((a, j) => (j === i ? { ...a, ...x } as WorkflowAction : a)) });
  const condition = (i: number, x: object) => set({ conditions: f.conditions.map((c, j) => (j === i ? { ...c, ...x } : c)) });
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(""); const { name, trigger, conditions, actions, enabled, requireApproval } = f; try { await api(f.id ? `workflows/${f.id}` : "workflows", f.id ? "PATCH" : "POST", { name, trigger, conditions, actions, enabled, requireApproval }); onSaved(); } catch (x) { setError((x as Error).message); setBusy(false); } };
  return (
    <form onSubmit={save} className="space-y-6">
      {error && <Note tone="error">{error}</Note>}
      <Field label="Name" required>{(id) => <Input id={id} required maxLength={300} value={f.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
      <Field label="When">{(id) => <Select id={id} value={f.trigger} onChange={(e) => set({ trigger: e.target.value as Trigger, conditions: [] })}>{Object.entries(d.triggers).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select>}</Field>
      <fieldset><legend className="mb-2 text-sm font-medium text-zinc-300">Only if</legend><ul className="space-y-2">{f.conditions.map((c, i) => <li key={i} className="flex gap-2"><Select aria-label="Field" value={c.field} onChange={(e) => condition(i, { field: e.target.value })}>{fields.map((x) => <option key={x} value={x}>{humanize(x)}</option>)}</Select><Select aria-label="Comparison" value={c.op} onChange={(e) => condition(i, { op: e.target.value })}>{d.operators.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}</Select><Input aria-label="Value" required value={c.value} onChange={(e) => condition(i, { value: e.target.value })} /><Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label="Remove condition" onClick={() => set({ conditions: f.conditions.filter((_, j) => j !== i) })}><Trash2 size={14} /></Button></li>)}</ul><Button type="button" size="sm" variant="ghost" className="mt-2" onClick={() => set({ conditions: [...f.conditions, { field: fields[0], op: "equals", value: "" }] })}><Plus size={14} />Add condition</Button></fieldset>
      <fieldset><legend className="mb-2 text-sm font-medium text-zinc-300">Do this</legend><ol className="space-y-3">{f.actions.map((a, i) => <li key={i} className="space-y-3 rounded-lg border border-zinc-800 p-3"><div className="flex gap-2"><Select aria-label="Action" value={a.type} onChange={(e) => set({ actions: f.actions.map((x, j) => (j === i ? { ...BLANK[e.target.value as WorkflowAction["type"]] } : x)) })}>{Object.entries(d.actions).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select><Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label="Remove action" disabled={f.actions.length === 1} onClick={() => set({ actions: f.actions.filter((_, j) => j !== i) })}><Trash2 size={14} /></Button></div>
        {(a.type === "notify" || a.type === "create_task") && <Input aria-label="Title" placeholder="Title" required value={a.title} onChange={(e) => action(i, { title: e.target.value })} />}{a.type === "notify" && <Input aria-label="Details" placeholder="Details (optional)" value={a.body ?? ""} onChange={(e) => action(i, { body: e.target.value })} />}
        {a.type === "create_task" && <Field label="Due after (days)">{(id) => <Input id={id} type="number" min={0} max={365} value={a.dueInDays} onChange={(e) => action(i, { dueInDays: Number(e.target.value) })} />}</Field>}
        {a.type === "email_team" && <><Input aria-label="Subject" placeholder="Subject" required value={a.subject} onChange={(e) => action(i, { subject: e.target.value })} /><Textarea aria-label="Message" placeholder="Message" required value={a.body} onChange={(e) => action(i, { body: e.target.value })} /></>}
        {a.type === "tag_contact" && <Input aria-label="Tag" placeholder="Tag" required value={a.tag} onChange={(e) => action(i, { tag: e.target.value })} />}
        {a.type === "generate_report" && <Select aria-label="Report" value={a.report} onChange={(e) => action(i, { report: e.target.value })}>{["weekly", "monthly", "content", "audience", "engagement", "monetization", "crm"].map((r) => <option key={r} value={r}>{humanize(r)}</option>)}</Select>}
        {(a.type === "set_contact_stage" || a.type === "add_contact") && <Select aria-label="Stage" value={a.stage} onChange={(e) => action(i, { stage: e.target.value })}>{CONTACT_STAGES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select>}
        {a.type === "wait" && <Field label="Days" help="The run continues by itself afterwards.">{(id) => <Input id={id} type="number" min={1} max={90} required value={a.days} onChange={(e) => action(i, { days: Number(e.target.value) })} />}</Field>}
        {a.type === "ask_team" && <><Select aria-label="Role and skill" value={`${a.role}:${a.capability}`} onChange={(e) => { const [role, capability] = e.target.value.split(":"); action(i, { role, capability }); }}>{SKILLS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select><Input aria-label="Assignment details" placeholder="Details (optional)" value={a.assignment ?? ""} onChange={(e) => action(i, { assignment: e.target.value || undefined })} /></>}
        {a.type === "webhook" && (d.webhooks.length ? <Select aria-label="Webhook" required value={a.endpointId} onChange={(e) => action(i, { endpointId: e.target.value })}><option value="">Choose a webhook</option>{d.webhooks.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select> : <Note>Add one under <Link href="/dashboard/settings/webhooks" className="underline">Settings, Webhooks</Link> first.</Note>)}
        {a.type === "suggest_content" && <Input aria-label="Topic" placeholder="Topic (uses your niche if empty)" value={a.topic ?? ""} onChange={(e) => action(i, { topic: e.target.value || undefined })} />}</li>)}</ol>
        <Button type="button" size="sm" variant="ghost" className="mt-2" disabled={f.actions.length >= 10} onClick={() => set({ actions: [...f.actions, { ...BLANK.notify }] })}><Plus size={14} />Add action</Button><p className="mt-2 text-xs text-zinc-500">Text can include {fields.map((x) => `{{${x}}}`).join(", ")}.</p></fieldset>
      <Toggle label="Ask before running" help="Each run waits for an owner, admin or client to approve it." checked={f.requireApproval} onChange={(requireApproval) => set({ requireApproval })} />
      <BusyButton type="submit" busy={busy}>Save automation</BusyButton>
    </form>
  );
}
