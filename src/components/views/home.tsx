"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useApi } from "@/lib/client";
import type { Overview, Recommendation } from "@/lib/analytics";
import { Async, day, money, Note, num, PageHeader, Section, Status, when } from "../kit";
import { Chart, Stat } from "../charts";
import { useMe } from "../shell";
import { useTours } from "../tour";
import { api } from "@/lib/client";
import { Button } from "../ui/button";
import type { Row } from "../record-form";

const button = "inline-flex h-10 items-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-700";
function ClientHome() {
  const me = useMe();
  const posts = useApi<{ items: Row[] }>("posts?status=pending_approval");
  const content = useApi<{ items: Row[] }>("r/content?status=in_review");
  return <><PageHeader title={me.workspace.name} description="Work waiting for your approval." />
    <div className="grid gap-4 lg:grid-cols-2"><Section title="Posts"><Async of={posts}>{(d) => d.items.length ? <ul className="divide-y divide-zinc-800">{d.items.map((p) => <li key={p.id} className="py-3"><Link href={`/dashboard/calendar?post=${p.id}`} className="hover:underline"><p className="line-clamp-2 text-sm text-zinc-200">{String(p.content)}</p></Link><p className="text-xs text-zinc-500">{String(p.platform)}, {when(String(p.scheduledAt), me.workspace.timezone)}</p></li>)}</ul> : <p className="text-sm text-zinc-400">No posts are waiting.</p>}</Async></Section>
      <Section title="Content"><Async of={content}>{(d) => d.items.length ? <ul className="divide-y divide-zinc-800">{d.items.map((c) => <li key={c.id} className="py-3"><Link href={`/dashboard/cms/content?id=${c.id}`} className="text-sm text-zinc-200 hover:underline">{String(c.title)}</Link></li>)}</ul> : <p className="text-sm text-zinc-400">No drafts are waiting.</p>}</Async></Section></div></>;
}
/** Offered once. Saying no is remembered, and the tours stay under Help. */
function TourInvite() {
  const { data, start, reload } = useTours(), welcome = data?.tutorials[0];
  if (!data || !welcome || data.progress.length) return null;
  return <Note className="mb-4" action={<span className="flex gap-2"><Button size="sm" onClick={() => start(welcome)}>Start</Button><Button size="sm" variant="ghost" onClick={async () => { await api("tutorials", "POST", { tutorialId: welcome.id, step: 0, status: "dismissed" }).catch(() => {}); reload(); }}>Not now</Button></span>}>New here? Take a two-minute tour of the main areas.</Note>;
}
export function HomeView() {
  const me = useMe();
  return me.permissions.read ? <TeamHome /> : <ClientHome />;
}
function TeamHome() {
  const me = useMe();
  const tz = me.workspace.timezone;
  const analytics = useApi<Overview & { recommendations: Recommendation[] }>("analytics?days=30");
  const posts = useApi<{ items: Row[] }>("posts?status=scheduled");
  const attention = useApi<{ items: Row[] }>("posts?status=needs_manual");
  const tasks = useApi<{ items: Row[] }>("r/tasks?status=open&limit=6");
  const goals = useApi<{ items: Row[] }>("r/objectives?limit=4");
  const campaigns = useApi<{ items: Row[] }>("r/campaigns?status=active&limit=4");
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", timeZone: tz });
  return (
    <>
      <PageHeader title={`Hello${me.user.name ? `, ${me.user.name.split(" ")[0]}` : ""}`} description={today}><Link href="/dashboard/studio" className="inline-flex h-10 items-center rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 hover:bg-zinc-800">Write something</Link><Link href="/dashboard/calendar?new=1" className={button}>Schedule a post</Link></PageHeader>
      <TourInvite />
      {!me.user.onboardedAt && <Note className="mb-4" action={<Link href="/onboarding" className="font-medium text-violet-400 hover:underline">Set up</Link>}>Tell GrowAI about your niche and audience so its suggestions fit you.</Note>}
      {attention.data?.items.length ? <Note tone="warn" className="mb-4" action={<Link href={`/dashboard/calendar?post=${attention.data.items[0].id}`} className="font-medium underline">Open</Link>}>{attention.data.items.length === 1 ? "One post is" : `${attention.data.items.length} posts are`} ready for you to publish by hand.</Note> : null}
      <Async of={analytics}>{(a) => (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Posts published" value={num(a.publishing.published)} delta={a.publishing.published - a.publishing.previous} note="Last 30 days" />
            <Stat label="Followers gained" value={a.platforms.some((p) => p.followersGained !== null) ? num(a.platforms.reduce((s, p) => s + (p.followersGained ?? 0), 0)) : "—"} note={a.platforms.length ? "Across tracked platforms" : "Add numbers in Analytics"} />
            <Stat label="New contacts" value={num(a.crm.newContacts)} note="Last 30 days" />
            <Stat label="Revenue" value={money(a.revenue.cents, a.currency)} note={`${a.revenue.orders} paid orders`} />
          </div>
          <div className="grid gap-4 lg:grid-cols-5">
            <Section title="What to do next" className="lg:col-span-3">
              {a.recommendations.length ? <ol className="divide-y divide-zinc-800">{a.recommendations.map((r) => <li key={r.title} className="py-3 first:pt-0 last:pb-0"><Link href={r.href} className="group flex items-start justify-between gap-3"><span><span className="font-medium text-zinc-100 group-hover:underline">{r.title}</span><span className="mt-0.5 block text-sm text-zinc-400">{r.because}</span></span><ArrowRight size={16} className="mt-1 shrink-0 text-zinc-500" /></Link></li>)}</ol> : <p className="text-sm text-zinc-400">You are on top of everything we can measure. Nice work.</p>}
            </Section>
            <Section className="lg:col-span-2"><Chart title="Posts per week" kind="columns" points={a.publishing.weeks.map((w) => ({ label: w.week, value: w.published }))} target={{ label: "Target", value: a.publishing.weeklyTarget }} /><p className="mt-3 text-sm text-zinc-400">On target in {a.publishing.weeksOnTarget} of {a.publishing.weeks.length} weeks.</p></Section>
          </div>
        </>
      )}</Async>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Section title="Coming up" action={<Link href="/dashboard/calendar" className="text-sm text-violet-400 hover:underline">Calendar</Link>}><Async of={posts}>{(d) => d.items.length ? <ul className="divide-y divide-zinc-800">{d.items.slice(0, 5).map((p) => <li key={p.id} className="py-2.5"><Link href={`/dashboard/calendar?post=${p.id}`} className="block text-sm text-zinc-200 hover:underline"><span className="line-clamp-1">{String(p.title || p.content)}</span></Link><span className="text-xs text-zinc-500">{String(p.platform)}, {when(String(p.scheduledAt), tz)}</span></li>)}</ul> : <p className="text-sm text-zinc-400">Nothing is scheduled. Your next post is a good place to start.</p>}</Async></Section>
        <Section title="Follow-ups" action={<Link href="/dashboard/crm/creator?view=follow-ups" className="text-sm text-violet-400 hover:underline">All follow-ups</Link>}><Async of={tasks}>{(d) => d.items.length ? <ul className="divide-y divide-zinc-800">{d.items.map((t) => <li key={t.id} className="flex justify-between gap-3 py-2.5 text-sm"><span className="text-zinc-200">{String(t.title)}</span><span className={`shrink-0 text-xs ${t.dueAt && new Date(String(t.dueAt)) < new Date() ? "text-red-400" : "text-zinc-500"}`}>{t.dueAt ? `Due ${day(String(t.dueAt), "UTC")}` : ""}</span></li>)}</ul> : <p className="text-sm text-zinc-400">No open follow-ups.</p>}</Async></Section>
        <Section title="Objectives" action={<Link href="/dashboard/analytics?tab=objectives" className="text-sm text-violet-400 hover:underline">Manage</Link>}><Async of={goals}>{(d) => d.items.length ? <ul className="space-y-3">{d.items.map((o) => { const p = o.progress as { value: number | null; percent: number | null }; return <li key={o.id} className="text-sm"><div className="flex justify-between"><span className="text-zinc-200">{String(o.title)}</span><span className="text-zinc-400">{p.value === null ? "No data yet" : `${num(p.value)} of ${num(Number(o.target))}`}</span></div><div className="mt-1.5 h-1.5 rounded-full bg-zinc-800"><div className="h-full rounded-full" style={{ width: `${Math.min(100, p.percent ?? 0)}%`, background: "var(--chart)" }} /></div></li>; })}</ul> : <p className="text-sm text-zinc-400">Set a target and progress is counted from your real activity.</p>}</Async></Section>
        <Section title="Active campaigns" action={<Link href="/dashboard/crm/campaigns" className="text-sm text-violet-400 hover:underline">All campaigns</Link>}><Async of={campaigns}>{(d) => d.items.length ? <ul className="divide-y divide-zinc-800">{d.items.map((c) => <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><Link href={`/dashboard/crm/campaigns?id=${c.id}`} className="text-zinc-200 hover:underline">{String(c.name)}</Link><span className="flex items-center gap-2 text-xs text-zinc-500">{c.endsAt ? `Ends ${day(String(c.endsAt), "UTC")}` : ""}<Status value="active" /></span></li>)}</ul> : <p className="text-sm text-zinc-400">No campaign is running.</p>}</Async></Section>
      </div>
    </>
  );
}
