"use client";
import { useSearchParams } from "next/navigation";
import { api, useApi } from "@/lib/client";
import type { Capability } from "@/lib/social/capabilities";
import type { Platform } from "@/lib/platforms";
import { Async, BusyButton, Note, num, PageHeader, relative, Section, Status, Table, useAction, useFeedback } from "../kit";
import { Requires, useMe } from "../shell";

interface Account { id: string; platform: Platform; handle: string; displayName: string | null; status: string; lastError: string | null; lastSyncedAt: string | null }
type Entry = Omit<Capability, "env"> & { platform: Platform; configured: boolean };
export function SocialView() {
  const me = useMe(), q = useSearchParams();
  const res = useApi<{ accounts: Account[]; platforms: Entry[]; limit: number | null }>("social");
  const { busy, run } = useAction(); const { confirm } = useFeedback();
  const connect = (p: string) => run(p, async () => { window.location.assign((await api<{ url: string }>(`social/connect/${p.toLowerCase()}`, "POST", undefined)).url); await new Promise((r) => setTimeout(r, 4000)); });
  const disconnect = async (a: Account) => { if (await confirm({ title: `Disconnect ${a.handle}?`, body: `GrowAI deletes its access to this ${a.platform} account. Upcoming automatic posts become reminders. To revoke the permission entirely, also remove GrowAI in ${a.platform}'s settings.`, action: "Disconnect" })) { await run(a.id, () => api(`social/${a.id}`, "DELETE"), "Disconnected"); res.reload(); } };
  const mark = (v: boolean | string) => v === true || v === "auto" ? "Automatic" : v === "assisted" ? "Reminder" : "Not available";
  return (
    <Requires permission="read">
      <PageHeader title="Social accounts" description="Connect through each platform's own sign-in. GrowAI never sees your password." />
      {q.get("connected") && <Note tone="ok" className="mb-4">Connected {q.get("connected")}. The first sync has started.</Note>}{q.get("error") && <Note tone="error" className="mb-4">{q.get("error")}</Note>}
      <Async of={res}>{(d) => <div className="space-y-6">
        {d.accounts.length > 0 && <Section title="Connected" description={d.limit === null ? undefined : `${d.accounts.filter((a) => a.status !== "revoked").length} of ${d.limit} on your plan`}><ul className="divide-y divide-zinc-800">{d.accounts.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="font-medium text-zinc-100">{a.handle} <span className="font-normal text-zinc-500">{a.platform}</span></p><p className="text-sm text-zinc-400">{a.lastError ?? (a.status === "revoked" ? "Disconnected. Its history is kept." : a.lastSyncedAt ? `Synced ${relative(a.lastSyncedAt)}` : "Waiting for the first sync")}</p></div><Status value={a.status} />{a.status !== "revoked" && <>{me.permissions.write && a.status !== "expired" && <BusyButton size="sm" variant="outline" busy={busy === `sync${a.id}`} onClick={() => run(`sync${a.id}`, () => api(`social/${a.id}`, "POST"), "Sync started")}>Sync now</BusyButton>}{me.permissions.manage && <BusyButton size="sm" variant="ghost" busy={busy === a.id} onClick={() => disconnect(a)}>Disconnect</BusyButton>}</>}{a.status !== "connected" && me.permissions.manage && <BusyButton size="sm" busy={busy === a.platform} onClick={() => connect(a.platform)}>Reconnect</BusyButton>}</li>)}</ul></Section>}
        <Section title="Add an account"><ul className="grid gap-3 sm:grid-cols-2">{d.platforms.map((p) => <li key={p.platform} className="flex flex-col items-start gap-3 rounded-lg border border-zinc-800 p-4 sm:flex-row"><div className="flex-1"><p className="font-medium text-zinc-100">{p.platform}</p><p className="mt-1 text-sm text-zinc-400">{p.requirement}</p></div>{p.configured ? me.permissions.manage && <BusyButton size="sm" busy={busy === p.platform} onClick={() => connect(p.platform)}>Connect</BusyButton> : <span className="shrink-0 text-xs text-zinc-500">Not set up on this server</span>}</li>)}</ul></Section>
        <section><h2 className="mb-1 text-lg font-semibold text-zinc-50">What works where</h2><p className="mb-3 text-sm text-zinc-400">Platforms differ in what they allow. Where automatic publishing is not possible, GrowAI reminds you and hands you the finished post.</p><Table label="Platform capabilities" head={["Platform", "Text posts", "Image posts", "Video", "Followers", "Post results", "Watch time", "Comments", "Character limit"]}>{d.platforms.map((p) => <tr key={p.platform} className="[&_td]:whitespace-nowrap"><td className="font-medium text-zinc-100">{p.platform}</td>{[p.text, p.image, p.video, p.followers, p.postMetrics, p.watchTime, p.comments].map((v, i) => <td key={i} className={mark(v) === "Not available" ? "text-zinc-500" : "text-zinc-300"}>{mark(v)}</td>)}<td className="tabular-nums">{num(p.maxChars)}</td></tr>)}</Table><p className="mt-3 text-sm text-zinc-500">Direct messages are not synced from any platform; they need separate permissions from each network.</p></section>
      </div>}</Async>
    </Requires>
  );
}
