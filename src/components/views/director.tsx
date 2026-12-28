"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, useApi } from "@/lib/client";
import type { planSchema } from "@/lib/ai/director";
import type { z } from "zod";
import { Async, BusyButton, day, Empty, humanize, Note, PageHeader, Section, Table, useAction } from "../kit";
import { AiOff } from "./studio";
import { Requires, useMe } from "../shell";
import { Select } from "../ui/select";

interface Plan { id: string; period: string; createdAt: string; plan: z.infer<typeof planSchema>; evidence: { publishing: { published: number }; platforms: unknown[]; content: { measuredPosts: number } } }
export function DirectorView() {
  const me = useMe(), router = useRouter();
  const res = useApi<{ items: Plan[] }>("director");
  const { busy, run } = useAction();
  const [chosen, setChosen] = useState("");
  const make = async (period: "weekly" | "monthly") => { const p = await run(period, () => api<Plan>("director", "POST", { period }), "Your plan is ready"); if (p) { setChosen(p.id); res.reload(); } };
  return (
    <Requires permission="read">
      <PageHeader title="Marketing director" description="A plan built from your own results, with the reason behind each step.">{me.permissions.write && <><BusyButton variant="outline" busy={busy === "monthly"} disabled={!me.services.ai || Boolean(busy)} onClick={() => make("monthly")}>Plan the month</BusyButton><BusyButton busy={busy === "weekly"} disabled={!me.services.ai || Boolean(busy)} onClick={() => make("weekly")}>Plan the week</BusyButton></>}</PageHeader>
      <AiOff />
      <Async of={res}>{({ items }) => { const p = items.find((i) => i.id === chosen) ?? items[0]; if (!p) return <Empty title="No plans yet">Publish and record a few results first if you can. The more it can measure, the less it has to estimate.</Empty>; const x = p.plan; return (
        <div className="space-y-4">
          {items.length > 1 && <Select aria-label="Plan" className="w-auto" value={p.id} onChange={(e) => setChosen(e.target.value)}>{items.map((i) => <option key={i.id} value={i.id}>{humanize(i.period)} plan, {day(i.createdAt)}</option>)}</Select>}
          <Section><p className="text-xs text-zinc-500">{humanize(p.period)} plan, {day(p.createdAt)}. Built from {p.evidence.publishing.published} published posts, {p.evidence.content.measuredPosts} with results, and {p.evidence.platforms.length} tracked platforms over 60 days.</p><h2 className="mt-3 text-xl font-semibold text-zinc-50">{x.focus}</h2><p className="mt-2 leading-relaxed text-zinc-300">{x.summary}</p></Section>
          <Section title="Actions" action={me.permissions.write && <BusyButton size="sm" variant="secondary" busy={busy === "tasks"} onClick={() => run("tasks", async () => { await api("director", "PUT", { planId: p.id }); router.push("/dashboard/crm/campaigns?view=tasks"); }, "Added to your tasks")}>Add all to tasks</BusyButton>}><ol className="divide-y divide-zinc-800">{x.actions.map((a, i) => <li key={i} className="py-3 first:pt-0"><p className="font-medium text-zinc-100">{a.title} <span className="ml-1 text-sm font-normal text-zinc-500">{a.day}</span></p><p className="mt-1 text-sm text-zinc-400">{a.reasoning}</p><p className="mt-1 text-sm text-zinc-300">Judge it by: {a.measureBy}</p></li>)}</ol></Section>
          <Section title="What the numbers say"><ul className="space-y-3">{x.insights.map((i, k) => <li key={k} className="text-sm"><p className="text-zinc-100"><span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-medium ${i.basis === "measured" ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-800 text-zinc-300"}`}>{i.basis === "measured" ? "Measured" : "Estimate"}</span>{i.finding}</p><p className="mt-1 text-zinc-400">{i.evidence}</p></li>)}</ul></Section>
          {x.contentDistribution.length > 0 && <Table label="Where to post" head={["Platform", "Posts a week", "Formats", "Why"]}>{x.contentDistribution.map((d, i) => <tr key={i}><td className="font-medium text-zinc-100">{d.platform}</td><td>{d.postsPerWeek}</td><td>{d.formats}</td><td className="text-zinc-400">{d.reasoning}</td></tr>)}</Table>}
          <div className="grid gap-4 md:grid-cols-2">
            <Section title={x.campaign.name} description={x.campaign.objective}><p className="text-sm text-zinc-300">{x.campaign.kpi}: {x.campaign.target}</p></Section>
            {x.audienceSegments.length > 0 && <Section title="Who to speak to"><ul className="space-y-3 text-sm">{x.audienceSegments.map((s, i) => <li key={i}><p className="font-medium text-zinc-100">{s.segment}</p><p className="text-zinc-400">{s.need}</p><p className="text-zinc-300">{s.message}</p></li>)}</ul></Section>}
            {x.contentGaps.length > 0 && <Section title="Content gaps"><ul className="space-y-3 text-sm">{x.contentGaps.map((g, i) => <li key={i}><p className="font-medium text-zinc-100">{g.gap}</p><p className="text-zinc-400">{g.reasoning}</p></li>)}</ul></Section>}
            {x.correctiveActions.length > 0 && <Section title="Fix first"><ul className="space-y-3 text-sm">{x.correctiveActions.map((c, i) => <li key={i}><p className="font-medium text-zinc-100">{c.problem}</p><p className="text-zinc-400">{c.action}</p></li>)}</ul></Section>}
          </div>
          <Note>This is advice, not a promise. Test one change at a time and compare the metric named beside it.</Note>
        </div>); }}</Async>
    </Requires>
  );
}
