"use client";
import { useState, type FormEvent } from "react";
import { api, useApi } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Async, BusyButton, Field, PageHeader, relative, Section, Status, useAction } from "../kit";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

export interface Ticket { id: string; subject: string; status: string; priority: string; updatedAt: string; user?: { email: string; plan: string }; messages: { id: string; body: string; fromStaff: boolean; createdAt: string }[] }
export const Messages = ({ t, staffSide }: { t: Ticket; staffSide?: boolean }) => <ul className="space-y-3">{t.messages.map((m) => <li key={m.id} className={cn("max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm", m.fromStaff === Boolean(staffSide) ? "ml-auto bg-violet-600 text-white" : "bg-zinc-800 text-zinc-100")}><p className="whitespace-pre-line">{m.body}</p><p className={cn("mt-1 text-xs", m.fromStaff === Boolean(staffSide) ? "text-violet-100" : "text-zinc-400")}>{m.fromStaff ? "Support" : t.user?.email ?? "You"}, {relative(m.createdAt)}</p></li>)}</ul>;
export function SupportView() {
  const res = useApi<{ items: Ticket[] }>("support");
  const { busy, run } = useAction();
  const [subject, setSubject] = useState(""), [message, setMessage] = useState(""), [reply, setReply] = useState<Record<string, string>>({});
  const create = async (e: FormEvent) => { e.preventDefault(); if (await run("new", () => api("support", "POST", { subject, message }), "Message sent")) { setSubject(""); setMessage(""); res.reload(); } };
  const send = async (id: string) => { if (await run(id, () => api("support", "POST", { ticketId: id, message: reply[id] }))) { setReply({ ...reply, [id]: "" }); res.reload(); } };
  return <><PageHeader title="Support" description="Tell us what happened and what you expected. We answer here and notify you." />
    <div className="grid items-start gap-5 lg:grid-cols-2"><Section title="New message"><form onSubmit={create} className="space-y-4"><Field label="Subject" required>{(id) => <Input id={id} required maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} />}</Field><Field label="Message" required help="Never include a password or card number.">{(id) => <Textarea id={id} required rows={6} maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)} />}</Field><BusyButton type="submit" busy={busy === "new"}>Send</BusyButton></form></Section>
      <div className="space-y-4"><Async of={res}>{(d) => d.items.length ? <ul className="space-y-3">{d.items.map((t) => <li key={t.id}><details className="rounded-xl border border-zinc-800 bg-zinc-900 p-4" open={t.status === "answered"}><summary className="cursor-pointer"><span className="mr-2 font-medium text-zinc-100">{t.subject}</span><Status value={t.status} /></summary><div className="mt-4 space-y-4"><Messages t={t} /><Textarea aria-label="Reply" placeholder="Reply" className="min-h-16" value={reply[t.id] ?? ""} onChange={(e) => setReply({ ...reply, [t.id]: e.target.value })} /><BusyButton size="sm" busy={busy === t.id} disabled={!reply[t.id]?.trim()} onClick={() => send(t.id)}>Send reply</BusyButton></div></details></li>)}</ul> : <p className="text-sm text-zinc-400">Your conversations with us appear here.</p>}</Async></div></div></>;
}
