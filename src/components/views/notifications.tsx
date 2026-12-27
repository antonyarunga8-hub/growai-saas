"use client";
import Link from "next/link";
import { api, useApi } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Async, BusyButton, Empty, Note, PageHeader, relative, useAction } from "../kit";

interface N { id: string; title: string; body: string | null; href: string | null; readAt: string | null; createdAt: string }
export function NotificationsView() {
  const res = useApi<{ items: N[]; unread: number; announcements: { id: string; title: string; body: string }[] }>("notifications");
  const { busy, run } = useAction();
  const read = async (ids?: string[]) => { await run("read", () => api("notifications", "POST", ids ? { ids } : {})); res.reload(); };
  return <Async of={res}>{(d) => <><PageHeader title="Notifications" description={d.unread ? `${d.unread} unread` : "You are all caught up."}><Link href="/dashboard/settings/notifications" className="text-sm text-violet-400 hover:underline">Preferences</Link>{d.unread > 0 && <BusyButton variant="outline" busy={busy === "read"} onClick={() => read()}>Mark all as read</BusyButton>}</PageHeader>
    {d.announcements.map((a) => <Note key={a.id} className="mb-4"><strong className="font-medium">{a.title}</strong> {a.body}</Note>)}
    {d.items.length ? <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900">{d.items.map((n) => { const body = <><span className={cn("mt-2 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-violet-500")} /><span className="min-w-0 flex-1"><span className={cn("block", n.readAt ? "text-zinc-300" : "font-medium text-zinc-50")}>{n.title}{!n.readAt && <span className="sr-only"> (unread)</span>}</span>{n.body && <span className="mt-0.5 block text-sm text-zinc-400">{n.body}</span>}</span><span className="shrink-0 text-xs text-zinc-500">{relative(n.createdAt)}</span></>; const style = "flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-zinc-800/60"; return <li key={n.id}>{n.href ? <Link href={n.href} className={style} onClick={() => !n.readAt && void read([n.id])}>{body}</Link> : <button className={style} onClick={() => !n.readAt && read([n.id])}>{body}</button>}</li>; })}</ul> : <Empty title="Nothing yet">Approvals, publishing results, new leads and security notices arrive here.</Empty>}</>}</Async>;
}
