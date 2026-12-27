"use client";
import { api, useApi } from "@/lib/client";
import { Async, BusyButton, humanize, money, Note, Section, Table, useAction } from "./kit";
import { useMe } from "./shell";

interface Item { id: string; name: string; role: string; members: number; published: number; weeksOnTarget: number; weeks: number; newContacts: number; revenueCents: number; currency: string; pending: number; failed: number }
export function AgencyOverview() {
  const me = useMe();
  const res = useApi<{ items: Item[] }>("agency");
  const { busy, run } = useAction();
  return (
    <Section title="Client workspaces" description="The last 30 days across every workspace you administer." className="mb-6">
      <Async of={res}>{({ items }) => <Table label="Client workspaces" head={["Workspace", "Your role", "People", "Posts", "Weeks on target", "New contacts", "Revenue", "Needs attention", null]}>{items.map((w) => <tr key={w.id}><td className="font-medium text-zinc-50">{w.name}</td><td>{humanize(w.role)}</td><td>{w.members}</td><td>{w.published}</td><td className="whitespace-nowrap">{w.weeksOnTarget} of {w.weeks}</td><td>{w.newContacts}</td><td>{money(w.revenueCents, w.currency)}</td><td className="whitespace-nowrap">{[w.pending && `${w.pending} to approve`, w.failed && `${w.failed} failed`].filter(Boolean).join(", ") || "Nothing"}</td><td>{w.id !== me.workspace.id && <BusyButton size="sm" variant="outline" busy={busy === w.id} onClick={() => run(w.id, async () => { await api("workspaces", "PUT", { id: w.id }); window.location.assign("/dashboard"); })}>Open</BusyButton>}</td></tr>)}</Table>}</Async>
      {me.plan !== "AGENCY" && <Note className="mt-4">Up to 25 client workspaces, client approvals and agency reports are part of the Agency plan.</Note>}
    </Section>
  );
}
