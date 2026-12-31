"use client";
import { useState, type DragEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Repeat } from "lucide-react";
import { isVideo } from "@/lib/social/capabilities";
import { api, useApi } from "@/lib/client";
import { cn } from "@/lib/utils";
import { DAY, fromZonedInput, isoDay, toZonedInput } from "@/lib/dates";
import { PLATFORMS } from "@/lib/platforms";
import { Async, BusyButton, copy, Field, humanize, Modal, Note, PageHeader, Status, useAction, useFeedback, when } from "../kit";
import { DRAFT_KEY } from "../generation";
import { PostEditor, type Post } from "../post-editor";
import { useMe } from "../shell";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select } from "../ui/select";

type Mode = "day" | "week" | "month";
const STATUSES = ["draft", "pending_approval", "scheduled", "needs_manual", "published", "failed"];
const date = (iso: string) => new Date(`${iso}T00:00:00Z`);
const shift = (iso: string, days: number) => isoDay(new Date(date(iso).getTime() + days * DAY));
const monday = (iso: string) => shift(iso, -((date(iso).getUTCDay() + 6) % 7));
const label = (iso: string, o: Intl.DateTimeFormatOptions) => date(iso).toLocaleDateString(undefined, { ...o, timeZone: "UTC" });
const shownAt = (p: Post) => p.publishedAt ?? p.scheduledAt;
const DOT: Record<string, string> = { published: "bg-emerald-500", failed: "bg-red-500", needs_manual: "bg-amber-500", pending_approval: "bg-amber-500", draft: "bg-zinc-500" };

export function CalendarView() {
  const me = useMe();
  const tz = me.workspace.timezone;
  const router = useRouter();
  const params = useSearchParams();
  const { run } = useAction();
  const today = toZonedInput(new Date(), tz).slice(0, 10);
  const [mode, setMode] = useState<Mode>("month"), [at, setAt] = useState(today);
  const [platform, setPlatform] = useState(""), [status, setStatus] = useState("");
  const [creating, setCreating] = useState<Partial<Post> | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const first = mode === "day" ? at : mode === "week" ? monday(at) : monday(`${at.slice(0, 7)}-01`);
  const monthEnd = shift(isoDay(new Date(Date.UTC(+at.slice(0, 4), +at.slice(5, 7), 1))), -1);
  const length = mode === "day" ? 1 : mode === "week" ? 7 : (date(monday(monthEnd)).getTime() - date(first).getTime()) / DAY + 7;
  const days = Array.from({ length }, (_, i) => shift(first, i));
  const from = fromZonedInput(`${first}T00:00`, tz).toISOString(), to = fromZonedInput(`${shift(first, length)}T00:00`, tz).toISOString();
  const list = useApi<{ items: Post[] }>(`posts?${new URLSearchParams({ from, to, platform, status })}`);

  // Links from notifications, the studio and approved content all land here.
  const linked = params.get("post"), contentId = params.get("content"), wantsNew = params.get("new");
  const content = useApi<{ record: { id: string; title: string; body: string; platform: Post["platform"] | null; campaignId: string | null } }>(contentId ? `content/${contentId}` : null);
  const saved = wantsNew && typeof window !== "undefined" ? sessionStorage.getItem(DRAFT_KEY) : null;
  const fromContent = content.data && { content: content.data.record.body, title: content.data.record.title, platform: content.data.record.platform ?? undefined, campaignId: content.data.record.campaignId, contentItemId: content.data.record.id };
  const draft = creating ?? (wantsNew ? (saved ? JSON.parse(saved) as Partial<Post> : {}) : contentId ? fromContent ?? null : null);
  const show = (id: string | null) => router.replace(id ? `/dashboard/calendar?post=${id}` : "/dashboard/calendar", { scroll: false });
  const closeEditor = () => { setCreating(null); sessionStorage.removeItem(DRAFT_KEY); if (wantsNew || contentId) show(null); };

  const move = (e: DragEvent, day: string) => {
    e.preventDefault(); setOver(null);
    const post = list.data?.items.find((p) => p.id === e.dataTransfer.getData("text/plain"));
    if (!post) return;
    const next = fromZonedInput(`${day}T${toZonedInput(post.scheduledAt, tz).slice(11)}`, tz);
    if (next.toISOString() !== post.scheduledAt) void run("move", async () => { await api(`posts/${post.id}`, "PATCH", { scheduledAt: next.toISOString() }); list.reload(); }, `Moved to ${label(day, { weekday: "long", day: "numeric", month: "long" })}`);
  };
  const step = (dir: 1 | -1) => setAt(mode === "month" ? isoDay(new Date(Date.UTC(+at.slice(0, 4), +at.slice(5, 7) - 1 + dir, 1))) : shift(at, dir * (mode === "week" ? 7 : 1)));
  const movable = (p: Post) => me.permissions.write && ["draft", "pending_approval", "scheduled", "failed", "needs_manual"].includes(p.status);
  const title = mode === "month" ? label(at, { month: "long", year: "numeric" }) : mode === "day" ? label(at, { weekday: "long", day: "numeric", month: "long" }) : `${label(first, { day: "numeric", month: "short" })} to ${label(shift(first, 6), { day: "numeric", month: "short", year: "numeric" })}`;
  const newAt = (day: string) => { const d = fromZonedInput(`${day}T09:00`, tz); setCreating({ scheduledAt: (d.getTime() > Date.now() ? d : new Date(Date.now() + 3_600_000)).toISOString() }); };
  const chip = (p: Post) => (
    <li key={p.id}><button draggable={movable(p)} onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)} onClick={() => show(p.id)} className={cn("flex w-full items-start gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-left text-xs hover:border-zinc-600", movable(p) && "cursor-grab")}>
      <span aria-hidden className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", DOT[p.status] ?? "bg-violet-500")} /><span className="min-w-0"><span className="block truncate text-zinc-200">{p.title || p.content}</span><span className="text-zinc-500">{toZonedInput(shownAt(p), tz).slice(11)} {p.platform}<span className="sr-only">, {humanize(p.status)}</span>{p.recurrence && <Repeat size={10} className="ml-1 inline" aria-label="Repeats" />}</span></span></button></li>
  );
  return (
    <>
      <PageHeader title="Calendar" description={`Times are shown in ${tz.replace(/_/g, " ")}.`}>{me.permissions.write && <Button onClick={() => newAt(at < today ? today : at)}><Plus size={16} />New post</Button>}</PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft size={16} /></Button><Button variant="outline" size="icon" aria-label="Next" onClick={() => step(1)}><ChevronRight size={16} /></Button><Button variant="outline" onClick={() => setAt(today)}>Today</Button>
        <h2 className="px-2 text-lg font-semibold text-zinc-50" aria-live="polite">{title}</h2><div className="flex-1" />
        <Select aria-label="Platform" className="w-auto" value={platform} onChange={(e) => setPlatform(e.target.value)}><option value="">All platforms</option>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</Select>
        <Select aria-label="Status" className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option>{STATUSES.map((s) => <option key={s} value={s}>{s === "needs_manual" ? "Ready to post" : humanize(s)}</option>)}</Select>
        <div role="group" aria-label="View" className="flex rounded-lg border border-zinc-700 p-0.5">{(["day", "week", "month"] as const).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className={cn("rounded-md px-3 py-1.5 text-sm", mode === m ? "bg-zinc-800 text-zinc-50" : "text-zinc-400 hover:text-zinc-100")}>{humanize(m)}</button>)}</div>
      </div>
      <Async of={list}>{({ items }) => (
        <div className={cn("grid gap-px overflow-hidden rounded-xl border border-zinc-800 bg-zinc-800", mode !== "day" && "md:grid-cols-7")}>
          {days.map((d) => { const posts = items.filter((p) => toZonedInput(shownAt(p), tz).startsWith(d)); const outside = mode === "month" && d.slice(0, 7) !== at.slice(0, 7); return (
            <section key={d} aria-label={label(d, { weekday: "long", day: "numeric", month: "long" })} onDragOver={(e) => { e.preventDefault(); setOver(d); }} onDragLeave={() => setOver(null)} onDrop={(e) => move(e, d)} className={cn("group p-1.5", mode === "month" ? "md:min-h-28" : "min-h-64", over === d ? "bg-violet-600/15" : outside ? "bg-zinc-950" : "bg-zinc-900", (outside || (!posts.length && mode === "month")) && "hidden md:block")}>
              <div className="mb-1 flex items-center justify-between px-1"><span className={cn("text-xs", d === today ? "rounded-full bg-violet-600 px-2 py-0.5 font-semibold text-white" : outside ? "text-zinc-600" : "text-zinc-400")}>{label(d, { weekday: "short" })} {+d.slice(8)}</span>{me.permissions.write && d >= today && <button aria-label={`New post on ${label(d, { day: "numeric", month: "long" })}`} onClick={() => newAt(d)} className="rounded p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100 focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"><Plus size={14} /></button>}</div>
              <ul className="space-y-1">{posts.map(chip)}</ul>
            </section>); })}
          {!items.length && mode === "month" && <p className="bg-zinc-900 p-8 text-center text-sm text-zinc-400 md:hidden">Nothing planned this month.</p>}
        </div>)}</Async>
      <Modal side open={Boolean(draft)} onClose={closeEditor} title="New post">{draft && <PostEditor initial={draft} onCancel={closeEditor} onSaved={() => { closeEditor(); list.reload(); }} />}</Modal>
      <Modal side open={Boolean(linked)} onClose={() => show(null)} title="Post">{linked && <PostDetails key={linked} id={linked} onChanged={list.reload} onClose={() => show(null)} />}</Modal>
    </>
  );
}

const METRICS = ["reach", "impressions", "likes", "comments", "shares", "saves", "clicks"];
function PostDetails({ id, onChanged, onClose }: { id: string; onChanged: () => void; onClose: () => void }) {
  const me = useMe();
  const res = useApi<Post>(`posts/${id}`);
  const { busy, run } = useAction();
  const { confirm, toast } = useFeedback();
  const [edit, setEdit] = useState(false), [note, setNote] = useState(""), [url, setUrl] = useState("");
  const [metrics, setMetrics] = useState<Record<string, string>>({});
  const act = async (action: string, extra: object = {}, done?: string) => { if (await run(action, () => api(`posts/${id}`, "POST", { action, ...extra }), done)) { res.reload(); onChanged(); } else if (action === "approve") res.reload(); /* somebody may have changed it */ };
  const remove = async (p: Post, series: boolean) => { if (await confirm({ title: series ? "Delete the whole series?" : "Delete this post?", body: series ? "Every upcoming post in this series is removed. Posts already published stay." : p.status === "published" ? "This removes it from GrowAI only. The post on the platform stays up." : "This cannot be undone.", action: "Delete" })) { if (await run("delete", () => api(`posts/${id}?series=${series}`, "DELETE"), "Deleted")) { onChanged(); onClose(); } } };
  return <Async of={res}>{(p) => edit ? <PostEditor post={p} onCancel={() => setEdit(false)} onSaved={() => { setEdit(false); res.reload(); onChanged(); }} /> : (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-400"><Status value={p.status} /><span>{p.platform}{p.socialAccount && ` as ${p.socialAccount.handle}`}</span><span>{when(p.publishedAt ?? p.scheduledAt, me.workspace.timezone)}</span>{p.recurrence && <span>Repeats {p.recurrence}</span>}{p.campaign && <span>{p.campaign.name}</span>}</div>
      {p.lastError && <Note tone={p.status === "failed" ? "error" : "warn"}>{p.lastError}</Note>}
      {p.status === "needs_manual" && <Note tone="warn">It is time to post this on {p.platform}. Copy it, publish it there, then mark it as published.</Note>}
      {p.title && <p className="font-medium text-zinc-50">{p.title}</p>}
      <p className="whitespace-pre-line rounded-lg border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-200">{p.content}{p.linkUrl && `\n\n${p.linkUrl}`}{p.hashtags && `\n\n${p.hashtags}`}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary user-supplied host */}
      {p.mediaUrl && (isVideo(p.mediaUrl) ? <video src={p.mediaUrl} controls preload="metadata" aria-label="Attached video" className="max-h-64 rounded-lg border border-zinc-800" /> : <img src={p.mediaUrl} alt="Attached" className="max-h-64 rounded-lg border border-zinc-800" />)}
      {p.externalUrl && <a href={p.externalUrl} target="_blank" rel="noopener noreferrer" className="block break-all text-sm text-violet-400 hover:underline">View on {p.platform}</a>}
      <div className="flex flex-wrap gap-2">
        {p.status === "pending_approval" && me.permissions.approve && <><BusyButton busy={busy === "approve"} onClick={() => act("approve", { seen: p.updatedAt }, "Approved and scheduled")}>Approve</BusyButton><BusyButton variant="outline" busy={busy === "reject"} onClick={() => act("reject", note ? { note } : {}, "Sent back to the author")}>Request changes</BusyButton></>}
        {me.permissions.write && <>
          {p.status === "failed" && p.mode === "auto" && <BusyButton busy={busy === "retry"} onClick={() => act("retry", {}, "Trying again now")}>Try again</BusyButton>}
          <Button variant="secondary" onClick={() => copy([p.content, p.linkUrl, p.hashtags].filter(Boolean).join("\n\n")).then(() => toast("Copied"))}>Copy text</Button>
          {["draft", "pending_approval", "scheduled", "failed", "needs_manual"].includes(p.status) && <Button variant="outline" onClick={() => setEdit(true)}>Edit</Button>}
          {p.status !== "publishing" && <Button variant="ghost" onClick={() => remove(p, false)}>Delete</Button>}{p.seriesId && <Button variant="ghost" onClick={() => remove(p, true)}>Delete series</Button>}
        </>}
      </div>
      {p.status === "pending_approval" && me.permissions.approve && <Field label="Note to the author">{(i) => <Input id={i} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />}</Field>}
      {["needs_manual", "failed", "scheduled"].includes(p.status) && me.permissions.write && <form onSubmit={(e) => { e.preventDefault(); void act("mark_published", url ? { url } : {}, "Marked as published"); }} className="rounded-lg border border-zinc-800 p-4"><Field label="Already posted it yourself?" help="Add the link so you can find it later.">{(i) => <div className="flex gap-2"><Input id={i} type="url" placeholder="https:// (optional)" value={url} onChange={(e) => setUrl(e.target.value)} /><BusyButton variant="outline" busy={busy === "mark_published"} type="submit">Mark as published</BusyButton></div>}</Field></form>}
      {p.status === "published" && (p.metric?.source === "api" ? <div><h3 className="mb-2 text-sm font-semibold text-zinc-100">Results from {p.platform}</h3><dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">{METRICS.filter((m) => p.metric![m] != null).map((m) => <div key={m}><dt className="text-xs text-zinc-500">{humanize(m)}</dt><dd className="text-zinc-100">{p.metric![m]}</dd></div>)}</dl></div>
        : me.permissions.write && <form onSubmit={(e) => { e.preventDefault(); void act("metrics", Object.fromEntries(METRICS.flatMap((m) => { const v = metrics[m] ?? p.metric?.[m]; return v != null && v !== "" ? [[m, Number(v)]] : []; })), "Results saved"); }}><h3 className="mb-1 text-sm font-semibold text-zinc-100">Results</h3><p className="mb-3 text-xs text-zinc-500">Copy these from {p.platform}. They power your best-time and best-format analysis.</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{METRICS.map((m) => <Field key={m} label={humanize(m)}>{(i) => <Input id={i} type="number" min={0} value={metrics[m] ?? String(p.metric?.[m] ?? "")} onChange={(e) => setMetrics((x) => ({ ...x, [m]: e.target.value }))} />}</Field>)}</div><BusyButton className="mt-3" size="sm" variant="secondary" type="submit" busy={busy === "metrics"}>Save results</BusyButton></form>)}
      {p.results && p.results.length > 0 && <div><h3 className="mb-2 text-sm font-semibold text-zinc-100">Publishing history</h3><ul className="space-y-2 text-sm">{p.results.map((r) => <li key={r.id} className="text-zinc-300">{humanize(r.outcome)} <span className="text-zinc-500">{when(r.createdAt, me.workspace.timezone)}</span>{r.error && <span className="block text-zinc-400">{r.error}</span>}</li>)}</ul></div>}
    </div>)}</Async>;
}
