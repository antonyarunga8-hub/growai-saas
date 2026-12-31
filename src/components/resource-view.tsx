"use client";
import { useDeferredValue, useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Columns3, Download, ExternalLink, List, Plus, Search, Upload } from "lucide-react";
import { api, useApi } from "@/lib/client";
import { RESOURCES, type Field as FieldDef, type ResourceDef } from "@/lib/resources/definitions";
import { Async, BusyButton, copy, day, Empty, Field, humanize, Modal, money, Note, num, Pager, relative, Status, Table, useAction, useFeedback } from "./kit";
import { RecordForm, type Row } from "./record-form";
import { ContactImport } from "./contact-import";
import { ContentReview } from "./content-review";
import { fillPlaceholders, placeholders } from "@/lib/placeholders";
import { useMe } from "./shell";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select } from "./ui/select";

const STATUSLIKE = ["status", "stage", "priority", "loyalty"];
export function Cell({ f, row, currency }: { f: FieldDef; row: Row; currency: string }) {
  const v = row[f.name];
  if (f.relation) return <>{String((row[f.relation.as] as Row | null)?.[f.relation.label] ?? "—")}</>;
  if (v == null || v === "" || (Array.isArray(v) && !v.length)) return <span className="text-zinc-500">—</span>;
  switch (f.type) {
    case "money": return <span className="tabular-nums">{money(Number(v), currency)}</span>;
    case "number": return <span className="tabular-nums">{num(Number(v))}</span>;
    case "date": return <span className="whitespace-nowrap">{day(String(v), "UTC")}</span>;
    case "bool": return <>{v ? "Yes" : "No"}</>;
    case "tags": return <span className="flex flex-wrap gap-1">{(v as string[]).map((t) => <span key={t} className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-300">{t}</span>)}</span>;
    case "url": return <a href={String(v)} target="_blank" rel="noopener noreferrer" className="break-all text-violet-400 hover:underline">{String(v)}</a>;
    case "select": return STATUSLIKE.includes(f.name) ? <Status value={String(v)} /> : <>{humanize(String(v))}</>;
    default: return <span className={f.type === "long" ? "line-clamp-2 whitespace-pre-line" : ""}>{String(v)}</span>;
  }
}
const titleOf = (def: ResourceDef, r: Row) => def.key === "orders" ? String((r.product as Row | null)?.name ?? "Order") : String(r[def.title] ?? "Untitled");

function Board({ def, items, onOpen, onMove, canWrite, currency }: { def: ResourceDef; items: Row[]; onOpen: (r: Row) => void; onMove: (r: Row, to: string) => void; canWrite: boolean; currency: string }) {
  const field = def.fields.find((f) => f.name === def.board)!;
  const value = def.fields.find((f) => f.type === "money" && f.list);
  const [over, setOver] = useState<string | null>(null);
  const movable = canWrite && !field.readOnly;
  const drop = (e: DragEvent, to: string) => { e.preventDefault(); setOver(null); const r = items.find((i) => i.id === e.dataTransfer.getData("text/plain")); if (r && r[field.name] !== to) onMove(r, to); };
  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {field.options!.map((o) => { const cards = items.filter((i) => i[field.name] === o); return (
        <section key={o} aria-label={humanize(o)} onDragOver={(e) => { if (movable) { e.preventDefault(); setOver(o); } }} onDragLeave={() => setOver(null)} onDrop={(e) => drop(e, o)} className={`w-64 shrink-0 rounded-xl border p-2 ${over === o ? "border-violet-500 bg-violet-600/10" : "border-zinc-800 bg-zinc-900"}`}>
          <h3 className="flex items-baseline justify-between px-2 py-1.5 text-sm font-medium text-zinc-200">{humanize(o)}<span className="text-xs font-normal text-zinc-500">{cards.length}{value && cards.length > 0 && ` · ${money(cards.reduce((s, c) => s + Number(c[value.name]), 0), currency)}`}</span></h3>
          <ul className="min-h-16 space-y-2">{cards.map((r) => (
            <li key={r.id} draggable={movable} onDragStart={(e) => e.dataTransfer.setData("text/plain", r.id)} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
              <button onClick={() => onOpen(r)} className="block w-full text-left text-sm font-medium text-zinc-100 hover:underline">{titleOf(def, r)}</button>
              <p className="mt-1 text-xs text-zinc-400">{[value && money(Number(r[value.name]), currency), (r.contact as Row | null)?.name, (r.company as Row | null)?.name, r.dueAt && `Due ${day(String(r.dueAt), "UTC")}`].filter(Boolean).map(String).join(" · ")}</p>
              {movable && <select aria-label={`Move ${titleOf(def, r)}`} value={o} onChange={(e) => onMove(r, e.target.value)} className="mt-2 w-full rounded border border-zinc-800 bg-zinc-900 px-1.5 py-1 text-xs text-zinc-300">{field.options!.map((x) => <option key={x} value={x}>{humanize(x)}</option>)}</select>}
            </li>))}</ul>
        </section>); })}
    </div>
  );
}

const ACTIVITY_LINK: Record<string, string> = { contacts: "contactId", companies: "companyId", deals: "dealId", campaigns: "campaignId" };
/** The shared relationship history, wherever the record is opened from. */
function History({ def, id }: { def: ResourceDef; id: string }) {
  const { permissions } = useMe();
  const detail = useApi(`r/${def.key}/${id}`);
  const { busy, run } = useAction();
  const [note, setNote] = useState(""); const [type, setType] = useState("note");
  const add = async (e: FormEvent) => { e.preventDefault(); if (await run("note", () => api("r/activities", "POST", { type, body: note, occurredAt: new Date().toISOString(), [ACTIVITY_LINK[def.key]]: id }))) { setNote(""); detail.reload(); } };
  return (
    <div className="mt-6 border-t border-zinc-800 pt-5"><h3 className="mb-3 text-sm font-semibold text-zinc-100">History</h3>
      {permissions.write && <form onSubmit={add} className="mb-4 flex gap-2"><Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} className="w-28 shrink-0">{["note", "email", "call", "meeting", "message"].map((t) => <option key={t} value={t}>{humanize(t)}</option>)}</Select><Input aria-label="What happened" required placeholder="What happened?" value={note} onChange={(e) => setNote(e.target.value)} /><BusyButton busy={busy === "note"} type="submit" variant="secondary">Log</BusyButton></form>}
      <Async of={detail}>{(d) => <ul className="space-y-3">{d.tasks?.filter((t: Row) => t.status === "open").map((t: Row) => <li key={t.id} className="text-sm"><span className="text-amber-300">To do</span> <span className="text-zinc-200">{String(t.title)}</span></li>)}{d.activities?.map((a: Row) => <li key={a.id} className="text-sm"><p className="whitespace-pre-line text-zinc-200">{String(a.body)}</p><p className="mt-0.5 text-xs text-zinc-500">{humanize(String(a.type))} · {relative(String(a.occurredAt))}</p></li>)}{!d.activities?.length && <li className="text-sm text-zinc-500">Nothing logged yet.</li>}</ul>}</Async>
    </div>
  );
}
function SegmentMembers({ id }: { id: string }) {
  const res = useApi(`segments/${id}/contacts`);
  return <div className="mt-6 border-t border-zinc-800 pt-5"><Async of={res}>{(d) => <><h3 className="mb-3 text-sm font-semibold text-zinc-100">{num(d.total)} matching contacts</h3><ul className="space-y-1.5 text-sm text-zinc-300">{d.items.map((c: Row) => <li key={c.id}>{String(c.name)} <span className="text-zinc-500">{String(c.email ?? "")}</span></li>)}</ul></>}</Async></div>;
}

function CampaignProgress({ id }: { id: string; updated: string }) {
  const res = useApi<{ record: Row; progress?: { value: number | null; percent: number | null; elapsedPercent: number } }>(`r/campaigns/${id}`), p = res.data?.progress;
  if (!res.data) return null;
  return <div className="mt-6 border-t border-zinc-800 pt-5"><h3 className="mb-2 text-sm font-semibold text-zinc-100">Progress</h3><p className="text-sm text-zinc-300">{!p ? "Set a KPI, a target, a start and an end date to follow progress here." : p.value === null ? "Nothing has been measured for this KPI yet." : `${p.value.toLocaleString("en")} of ${Number(res.data.record.kpiTarget).toLocaleString("en")} (${p.percent}%), with ${p.elapsedPercent}% of the time gone. Counted across the workspace between the campaign's dates.`}</p></div>;
}
interface Revision { id: string; data: Record<string, unknown>; by: string; createdAt: string }
function Revisions({ def, row, onChanged }: { def: ResourceDef; row: Row; onChanged: () => void }) {
  const { permissions } = useMe(), { busy, run } = useAction(), res = useApi<{ revisions?: Revision[] }>(`r/${def.key}/${row.id}`);
  const main = def.fields.find((f) => f.name === "body") ?? def.fields.find((f) => f.type === "long");
  return <div className="mt-6 border-t border-zinc-800 pt-5"><h3 className="mb-3 text-sm font-semibold text-zinc-100">Earlier versions</h3><Async of={res}>{(d) => d.revisions?.length ? <ul className="space-y-2">{d.revisions.map((r) => <li key={r.id}><details className="rounded-lg border border-zinc-800 px-3 py-2 text-sm"><summary className="cursor-pointer text-zinc-200">Until {relative(r.createdAt)} <span className="text-zinc-500">changed by {r.by}</span></summary><p className="mt-2 font-medium text-zinc-100">{String(r.data[def.title] ?? "")}</p>{main && <p className="mt-1 whitespace-pre-line text-zinc-300">{String(r.data[main.name] ?? "") || "Empty"}</p>}{permissions.write && <BusyButton size="sm" variant="outline" className="mt-3" busy={busy === r.id} onClick={async () => { if (await run(r.id, () => api(`r/${def.key}/${row.id}`, "POST", { action: "restore", revisionId: r.id }), "Restored")) { res.reload(); onChanged(); } }}>Restore</BusyButton>}</details></li>)}</ul> : <p className="text-sm text-zinc-500">No changes yet. Each edit keeps the version before it.</p>}</Async></div>;
}
function Details({ def, row, onEdit, onDeleted, onChanged, currency }: { def: ResourceDef; row: Row; onEdit: () => void; onDeleted: () => void; onChanged: () => void; currency: string }) {
  const { permissions } = useMe();
  const { confirm, toast } = useFeedback();
  const { busy, run } = useAction();
  const remove = async () => { if (await confirm({ title: `Delete ${titleOf(def, row)}?`, body: "This cannot be undone. Records linked to it stay, without the link.", action: "Delete" })) { if (await run("delete", () => api(`r/${def.key}/${row.id}`, "DELETE"), `${def.label} deleted`)) onDeleted(); } };
  const share = def.key === "affiliates" ? `/go/${row.code}` : def.key === "landing-pages" && row.published ? `/c/${row.slug}` : def.key === "knowledge" && row.published && row.slug ? `/docs/${row.slug}` : null;
  const router = useRouter();
  const blanks = def.key === "templates" ? placeholders(String(row.body ?? "")) : [], [filling, setFilling] = useState(false), [values, setValues] = useState<Record<string, string>>({});
  const startDraft = () => run("use", async () => { const c = await api<Row>("r/content", "POST", { title: row.name, body: fillPlaceholders(String(row.body ?? ""), values), platform: row.platform }); router.push(`/dashboard/cms/content?id=${c.id}`); });
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        {permissions.write && <><Button size="sm" onClick={onEdit}>Edit</Button><BusyButton size="sm" variant="outline" busy={busy === "delete"} onClick={remove}>Delete</BusyButton></>}
        {permissions.write && def.key === "templates" && <BusyButton size="sm" variant="outline" busy={busy === "use"} onClick={() => (blanks.length ? setFilling(true) : startDraft())}>Start a draft from this</BusyButton>}
        {share && <><Button size="sm" variant="outline" onClick={() => copy(window.location.origin + share).then(() => toast("Link copied"))}>Copy link</Button><a href={share} target="_blank" className="inline-flex items-center gap-1.5 px-2 text-xs text-violet-400 hover:underline">Open <ExternalLink size={12} /></a></>}
      </div>
      {filling && <form className="mb-6 space-y-3 rounded-lg border border-zinc-800 p-4" onSubmit={(e) => { e.preventDefault(); void startDraft(); }}><p className="text-sm text-zinc-400">Fill in what changes. Anything you leave empty stays in the draft for later.</p>{blanks.map((b) => <Field key={b} label={humanize(b)}>{(id) => <Input id={id} maxLength={500} value={values[b] ?? ""} onChange={(e) => setValues({ ...values, [b]: e.target.value })} />}</Field>)}<div className="flex gap-2"><BusyButton type="submit" size="sm" busy={busy === "use"}>Create the draft</BusyButton><Button type="button" size="sm" variant="ghost" onClick={() => setFilling(false)}>Cancel</Button></div></form>}
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{def.fields.map((f) => <div key={f.name} className={f.type === "long" ? "sm:col-span-2" : ""}><dt className="text-xs text-zinc-500">{f.label}</dt><dd className="mt-1 text-sm text-zinc-200 [&_.line-clamp-2]:line-clamp-none"><Cell f={f} row={row} currency={currency} /></dd></div>)}</dl>
      {def.key === "campaigns" && permissions.read && <CampaignProgress id={row.id} updated={row.updatedAt as string} />}
      {def.key === "content" && <ContentReview id={row.id} onChanged={onChanged} />}
      {def.key === "segments" && <SegmentMembers id={row.id} />}
      {def.revisions && permissions.read && <Revisions key={`${row.id}:${row.updatedAt}`} def={def} row={row} onChanged={onChanged} />}
      {ACTIVITY_LINK[def.key] && permissions.read && <History def={def} id={row.id} />}
    </>
  );
}

export function ResourceView({ resource, filter, preferBoard, initialId }: { resource: string; filter?: Record<string, string>; preferBoard?: boolean; initialId?: string }) {
  const def = RESOURCES[resource];
  const { permissions, workspace } = useMe();
  const { run } = useAction();
  const [q, setQ] = useState(""); const search = useDeferredValue(q);
  const [state, setState] = useState(""); const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const [board, setBoard] = useState(Boolean(preferBoard && def.board));
  const [open, setOpen] = useState<{ row: Row; edit: boolean } | "new" | null>(null);
  const statusField = def.fields.find((f) => f.name === def.board);
  const size = board ? 200 : 25;
  const params = new URLSearchParams({ ...filter, ...(search && { q: search }), ...(state && statusField && { [statusField.name]: state }), page: String(page), limit: String(size) });
  const list = useApi<{ items: Row[]; total: number }>(`r/${resource}?${params}`);
  const deepLink = useApi<{ record: Row }>(initialId ? `r/${resource}/${initialId}` : null);
  const [dismissed, setDismissed] = useState(false);
  const current = open ?? (deepLink.data && !dismissed ? { row: deepLink.data.record, edit: false } : null);
  const close = () => { setOpen(null); setDismissed(true); };
  const refresh = () => { list.reload(); if (initialId) deepLink.reload(); };
  const move = (row: Row, to: string) => run("move", async () => { await api(`r/${resource}/${row.id}`, "PATCH", { [def.board!]: to }); list.reload(); });
  const columns = def.fields.filter((f) => f.list);
  const filtered = Boolean(q || state);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1 sm:max-w-xs"><Search size={15} className="pointer-events-none absolute left-3 top-3 text-zinc-500" /><Input type="search" aria-label={`Search ${def.plural.toLowerCase()}`} placeholder={`Search ${def.plural.toLowerCase()}`} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-9" /></div>
        {statusField && !board && !filter?.[statusField.name] && <Select aria-label={statusField.label} className="w-auto" value={state} onChange={(e) => { setState(e.target.value); setPage(1); }}><option value="">Any {statusField.label.toLowerCase()}</option>{statusField.options!.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}</Select>}
        <div className="flex-1" />
        {def.board && <Button variant="outline" size="icon" aria-label={board ? "Show as list" : "Show as board"} title={board ? "Show as list" : "Show as board"} onClick={() => { setBoard(!board); setPage(1); setState(""); }}>{board ? <List size={16} /> : <Columns3 size={16} />}</Button>}
        <a href={`/api/v1/r/${resource}?${new URLSearchParams({ ...filter, ...(search && { q: search }), format: "csv" })}`} download aria-label="Download as CSV" title="Download as CSV" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800"><Download size={16} /></a>
        {resource === "contacts" && permissions.write && <Button variant="outline" onClick={() => setImporting(true)}><Upload size={16} />Import</Button>}
        {permissions.write && <Button onClick={() => setOpen("new")}><Plus size={16} />Add {def.label.toLowerCase()}</Button>}
      </div>
      {resource === "contacts" && <ContactImport open={importing} onClose={() => setImporting(false)} onDone={refresh} />}
      <Async of={list}>{(d) => d.total === 0 && !board
        ? filtered ? <Empty title="Nothing matches that search" action={<Button variant="outline" onClick={() => { setQ(""); setState(""); }}>Clear filters</Button>} /> : <Empty title={`No ${def.plural.toLowerCase()} yet`} action={permissions.write && <Button onClick={() => setOpen("new")}>Add {def.label.toLowerCase()}</Button>}>{def.empty}</Empty>
        : board ? <><Board def={def} items={d.items} canWrite={permissions.write} currency={workspace.currency} onOpen={(row) => setOpen({ row, edit: false })} onMove={move} />{d.total > d.items.length && <Note className="mt-3">Showing the first {d.items.length} of {d.total}. Switch to the list to see all of them.</Note>}</>
        : <><Table label={def.plural} head={[...(def.key === "orders" ? [] : []), ...columns.map((c) => c.label), ...(def.key === "objectives" ? ["Progress"] : [])]}>{d.items.map((r) => <tr key={r.id} className="hover:bg-zinc-800/40">{columns.map((c, i) => <td key={c.name} className="max-w-xs text-zinc-300">{i === 0 ? <button onClick={() => setOpen({ row: r, edit: false })} className="text-left font-medium text-zinc-50 hover:underline"><Cell f={c} row={r} currency={workspace.currency} /></button> : <Cell f={c} row={r} currency={workspace.currency} />}</td>)}{def.key === "objectives" && <td className="whitespace-nowrap text-zinc-300">{(() => { const p = r.progress as { value: number | null; percent: number | null; elapsedPercent: number }; return p.value === null ? "No data yet" : `${num(p.value)} (${p.percent}%), ${p.elapsedPercent}% of time gone`; })()}</td>}</tr>)}</Table><Pager page={page} total={d.total} size={size} onPage={setPage} /></>}</Async>
      <Modal side open={current !== null} onClose={close} title={current === "new" ? `Add ${def.label.toLowerCase()}` : current ? titleOf(def, current.row) : ""}>
        {current === "new" ? <RecordForm def={def} preset={filter} onCancel={close} onSaved={() => { close(); refresh(); }} />
          : current?.edit ? <RecordForm def={def} record={current.row} onCancel={() => setOpen({ row: current.row, edit: false })} onSaved={(row) => { setOpen({ row, edit: false }); refresh(); }} />
          : current && <Details def={def} row={current.row} currency={workspace.currency} onEdit={() => setOpen({ row: current.row, edit: true })} onDeleted={() => { close(); refresh(); }} onChanged={async () => { list.reload(); setOpen({ row: (await api(`r/${resource}/${current.row.id}`)).record, edit: false }); }} />}
      </Modal>
    </>
  );
}
