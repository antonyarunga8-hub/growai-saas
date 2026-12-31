"use client";
import Link from "next/link";
import { useApi } from "@/lib/client";
import { CRM_MODULES } from "@/lib/resources/definitions";
import { Async, humanize, money, num, PageHeader, Section, Table } from "../kit";
import { Bars, Chart, Stat } from "../charts";
import { Requires } from "../shell";

interface Data { currency: string; contacts: { total: number; subscribed: number; needFollowUp: number; byStage: { stage: string; count: number }[] }; pipelines: { pipeline: string; stages: { stage: string; count: number; valueCents: number }[] }[]; last90Days: { won: number; wonCents: number; lost: number; winRate: number | null }; tasks: { overdue: number; dueSoon: number }; openSupport: number; newContacts: { week: string; count: number }[]; topCustomers: { id: string; name: string; orders: number; cents: number }[] }
const PIPES: Record<string, [string, string]> = { SALES: ["Sales", "sales"], PARTNERSHIP: ["Partnerships", "partnerships"], INFLUENCER: ["Influencers", "influencers"] };
export function CrmOverview() {
  const res = useApi<Data>("crm/overview");
  return <Requires permission="read"><PageHeader title="CRM overview" description="Counted from your contacts, deals, orders and tasks." /><Async of={res}>{(d) => <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Contacts" value={num(d.contacts.total)} note={`${d.contacts.subscribed} subscribed`} /><Stat label="Won in 90 days" value={money(d.last90Days.wonCents, d.currency)} note={d.last90Days.winRate === null ? "No deals closed yet" : `${d.last90Days.won} deals, ${d.last90Days.winRate}% won`} /><Stat label="Follow-ups overdue" value={num(d.tasks.overdue)} note={`${d.tasks.dueSoon} due in 7 days`} /><Stat label="Quiet leads" value={num(d.contacts.needFollowUp)} note="Not contacted in 14 days" /></div>
    <div className="grid gap-4 lg:grid-cols-2"><Section><Chart title="New contacts per week" kind="columns" points={d.newContacts.map((w) => ({ label: w.week, value: w.count }))} /></Section><Section><Bars title="Contacts by stage" rows={d.contacts.byStage.map((s) => ({ label: humanize(s.stage), value: s.count }))} /></Section></div>
    <Section title="Open deals"><div className="grid gap-4 lg:grid-cols-3">{d.pipelines.map((p) => { const open = p.stages.filter((s) => !["won", "lost"].includes(s.stage)); return <div key={p.pipeline}><h3 className="mb-2 font-sans text-sm font-semibold tracking-normal text-zinc-100"><Link href={`/dashboard/crm/${PIPES[p.pipeline][1]}`} className="hover:underline">{PIPES[p.pipeline][0]}</Link></h3><Table label={PIPES[p.pipeline][0]} head={["Stage", "Deals", "Value"]}>{open.map((s) => <tr key={s.stage}><td>{humanize(s.stage)}</td><td>{s.count}</td><td>{money(s.valueCents, d.currency)}</td></tr>)}</Table></div>; })}</div></Section>
    {d.topCustomers.length > 0 && <Section title="Top customers"><Table label="Top customers" head={["Customer", "Orders", "Paid"]}>{d.topCustomers.map((c) => <tr key={c.id}><td><Link href={`/dashboard/crm/customers?id=${c.id}`} className="font-medium text-zinc-50 hover:underline">{c.name}</Link></td><td>{c.orders}</td><td>{money(c.cents, d.currency)}</td></tr>)}</Table></Section>}
    <Section title="Areas"><ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{CRM_MODULES.map((m) => <li key={m.key}><Link href={`/dashboard/crm/${m.key}`} className="font-medium text-zinc-100 hover:underline">{m.title}</Link><p className="text-sm text-zinc-400">{m.summary}</p></li>)}</ul></Section></div>}</Async></Requires>;
}
