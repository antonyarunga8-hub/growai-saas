"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, useApi } from "@/lib/client";
import { cn } from "@/lib/utils";
import { PLATFORMS } from "@/lib/platforms";
import { Async, BusyButton, Empty, Field, Note, PageHeader, relative, Status, useAction } from "../kit";
import { Requires, useMe } from "../shell";
import type { Row } from "../record-form";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";

interface Message { id: string; direction: "in" | "out" | "note"; author: string; body: string; sentAt: string }
interface Conversation { id: string; platform: string; participant: string; subject: string | null; status: string; sentiment: string | null; category: string | null; assigneeId: string | null; followUpAt: string | null; lastMessageAt: string; messages: Message[]; contact: { id: string; name: string } | null; canReply?: boolean }
export function InboxView() {
  const router = useRouter(), selected = useSearchParams().get("c");
  const [filter, setFilter] = useState({ status: "open", platform: "", sentiment: "", mine: "" });
  const res = useApi<{ items: Conversation[]; total: number }>(`inbox?${new URLSearchParams({ ...filter, limit: "50" })}`);
  const pick = (k: keyof typeof filter, label: string, options: [string, string][]) => <Select aria-label={label} className="w-auto" value={filter[k]} onChange={(e) => setFilter({ ...filter, [k]: e.target.value })}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>;
  return (
    <Requires permission="read">
      <PageHeader title="Inbox" description="Comments from Facebook Pages, Instagram and YouTube, answered one person at a time." />
      <div className="mb-4 flex flex-wrap gap-2">{pick("status", "Status", [["open", "Open"], ["pending", "Waiting on them"], ["closed", "Closed"], ["", "All"]])}{pick("platform", "Platform", [["", "All platforms"], ...PLATFORMS.map((p): [string, string] => [p, p])])}{pick("sentiment", "Sentiment", [["", "Any sentiment"], ["positive", "Positive"], ["neutral", "Neutral"], ["negative", "Negative"]])}{pick("mine", "Assignment", [["", "Everyone's"], ["true", "Assigned to me"]])}</div>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className={cn("lg:col-span-2", selected && "hidden lg:block")}><Async of={res}>{(d) => d.items.length ? <ul className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">{d.items.map((c) => <li key={c.id}><Link scroll={false} href={`/dashboard/inbox?c=${c.id}`} aria-current={selected === c.id || undefined} className={cn("block px-4 py-3 hover:bg-zinc-800/60", selected === c.id && "bg-violet-600/10")}><span className="flex justify-between gap-3 text-sm"><span className="truncate font-medium text-zinc-100">{c.participant}</span><span className="shrink-0 text-xs text-zinc-500">{relative(c.lastMessageAt)}</span></span><span className="mt-0.5 line-clamp-1 text-sm text-zinc-400">{c.messages[0]?.body}</span><span className="mt-1.5 flex gap-2 text-xs text-zinc-500">{c.platform}{c.sentiment && <Status value={c.sentiment} />}</span></Link></li>)}</ul> : <Empty title="Nothing here">New comments arrive every 30 minutes from connected accounts. {filter.status === "open" && "You have answered everything that is open."}</Empty>}</Async></div>
        <div className={cn("lg:col-span-3", !selected && "hidden lg:block")}>{selected ? <Thread key={selected} id={selected} onChanged={res.reload} onBack={() => router.replace("/dashboard/inbox")} /> : <Empty title="Choose a conversation" />}</div>
      </div>
    </Requires>
  );
}
function Thread({ id, onChanged, onBack }: { id: string; onChanged: () => void; onBack: () => void }) {
  const me = useMe();
  const res = useApi<Conversation>(`inbox/${id}`);
  const team = useApi<{ members: { userId: string; name: string }[] }>("members");
  const templates = useApi<{ items: Row[] }>("r/templates?kind=reply&limit=50");
  const { busy, run } = useAction();
  const [text, setText] = useState("");
  const done = () => { res.reload(); onChanged(); };
  const post = async (action: string, body: object, ok?: string) => { const r = await run(action, () => api(`inbox/${id}`, "POST", { action, ...body }), ok); if (r) done(); return r; };
  const patch = async (body: object) => { await run("patch", () => api(`inbox/${id}`, "PATCH", body)); done(); };
  return <Async of={res}>{(c) => (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900">
      <div className="border-b border-zinc-800 p-4"><button onClick={onBack} className="mb-2 text-sm text-violet-400 lg:hidden">Back to inbox</button><div className="flex flex-wrap items-center gap-2"><h2 className="font-sans text-base font-semibold tracking-normal text-zinc-50">{c.participant}</h2><Status value={c.status} />{c.sentiment && <Status value={c.sentiment} />}{c.category && <Status value={c.category} />}</div>{c.subject && <p className="mt-1 text-sm text-zinc-400">On: {c.subject}</p>}
        <p className="mt-1 text-sm">{c.contact ? <Link href={`/dashboard/crm/creator?id=${c.contact.id}`} className="text-violet-400 hover:underline">Contact: {c.contact.name}</Link> : me.permissions.write && <button className="text-violet-400 hover:underline" onClick={() => post("create_contact", {}, "Added to your audience")}>Add to audience</button>}</p></div>
      <ul className="max-h-[50vh] space-y-3 overflow-y-auto p-4">{c.messages.map((m) => <li key={m.id} className={cn("max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm", m.direction === "in" ? "bg-zinc-800 text-zinc-100" : m.direction === "out" ? "ml-auto bg-violet-600 text-white" : "ml-auto border border-dashed border-amber-500/50 bg-amber-500/10 text-zinc-100")}><p className="whitespace-pre-line">{m.body}</p><p className={cn("mt-1 text-xs", m.direction === "out" ? "text-violet-100" : "text-zinc-400")}>{m.direction === "note" ? `Private note by ${m.author}` : m.author}, {relative(m.sentAt)}</p></li>)}</ul>
      {me.permissions.write && <div className="space-y-3 border-t border-zinc-800 p-4">
        {!c.canReply && <Note>Replies cannot be sent from here. Copy your answer and post it on {c.platform}.</Note>}
        <Textarea aria-label="Reply or note" placeholder="Write a reply or a private note" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} className="min-h-20" />
        <div className="flex flex-wrap items-center gap-2">{c.canReply && <BusyButton size="sm" busy={busy === "reply"} disabled={!text.trim()} onClick={async () => { if (await post("reply", { text }, "Reply sent")) setText(""); }}>Send reply</BusyButton>}<BusyButton size="sm" variant="outline" busy={busy === "note"} disabled={!text.trim()} onClick={async () => { if (await post("note", { text })) setText(""); }}>Add private note</BusyButton>{me.services.ai && <BusyButton size="sm" variant="ghost" busy={busy === "assist"} onClick={async () => { const r = await post("assist", {}); if (r) setText((r as { suggestedReply: string }).suggestedReply); }}>Suggest a reply</BusyButton>}{templates.data && templates.data.items.length > 0 && <Select aria-label="Insert a template" className="h-8 w-auto py-1 text-xs" value="" onChange={(e) => setText(String(templates.data!.items.find((t) => t.id === e.target.value)?.body ?? ""))}><option value="">Insert template</option>{templates.data.items.map((t) => <option key={t.id} value={t.id}>{String(t.name)}</option>)}</Select>}</div>
        <div className="flex flex-wrap items-end gap-3 border-t border-zinc-800 pt-3"><Field label="Assigned to">{(i) => <Select id={i} className="w-44" value={c.assigneeId ?? ""} onChange={(e) => patch({ assigneeId: e.target.value || null })}><option value="">Nobody</option>{team.data?.members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}</Select>}</Field><Field label="Follow up on">{(i) => <Input id={i} type="date" className="w-40" value={c.followUpAt?.slice(0, 10) ?? ""} onChange={(e) => patch({ followUpAt: e.target.value ? `${e.target.value}T09:00:00Z` : null })} />}</Field><Button variant="outline" onClick={() => patch({ status: c.status === "closed" ? "open" : "closed" })}>{c.status === "closed" ? "Reopen" : "Close"}</Button></div>
      </div>}
    </div>)}</Async>;
}
