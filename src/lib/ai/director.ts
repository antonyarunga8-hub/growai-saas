import { z } from "zod";
import { prisma, json } from "../prisma";
import { objectiveProgress, overview, recommendations } from "../analytics";
import { DAY, startOfWeek, utcDay } from "../dates";
import { runAi, type AiActor } from "./gateway";

const s = z.string();
const o = z.strictObject;
export const planSchema = o({
  summary: s, focus: s,
  insights: z.array(o({ finding: s, evidence: s, basis: z.enum(["measured", "estimate"]) })),
  contentGaps: z.array(o({ gap: s, reasoning: s })),
  audienceSegments: z.array(o({ segment: s, need: s, message: s })),
  contentDistribution: z.array(o({ platform: s, postsPerWeek: z.number(), formats: s, reasoning: s })),
  campaign: o({ name: s, objective: s, kpi: s, target: s }),
  actions: z.array(o({ title: s, day: s, reasoning: s, measureBy: s, dueInDays: z.number() })),
  correctiveActions: z.array(o({ problem: s, action: s })),
});

/** The evidence is stored beside the plan, so a reader can check what each recommendation was based on. */
export async function createPlan(actor: AiActor, period: "weekly" | "monthly") {
  const workspaceId = actor.workspace.id;
  const end = new Date();
  const data = await overview(workspaceId, new Date(utcDay(end).getTime() - 60 * DAY), end);
  const [recs, objectives, campaigns, recent] = await Promise.all([
    recommendations(workspaceId, data),
    prisma.objective.findMany({ where: { workspaceId, endsAt: { gte: end } }, take: 10 }),
    prisma.campaign.findMany({ where: { workspaceId, status: { in: ["planning", "active"] } }, select: { name: true, status: true, objective: true, budgetCents: true, spentCents: true, endsAt: true }, take: 10 }),
    prisma.scheduledPost.findMany({ where: { workspaceId, status: { in: ["published", "scheduled"] } }, select: { platform: true, content: true, status: true }, orderBy: { scheduledAt: "desc" }, take: 20 }),
  ]);
  const evidence = {
    period: "last 60 days", publishing: data.publishing, funnel: data.funnel, revenueCents: data.revenue.cents, newContacts: data.crm.newContacts,
    platforms: data.platforms.map(({ series: _s, ...p }) => p), content: { ...data.content, top: data.content.top.slice(0, 5) }, ruleBasedFindings: recs,
    objectives: await Promise.all(objectives.map(async (x) => ({ title: x.title, metric: x.metric, target: x.target, endsAt: x.endsAt, ...(await objectiveProgress(x)) }))), campaigns,
  };
  const plan = await runAi(actor, {
    feature: `director-${period}`, quota: "strategy", schema: planSchema,
    input: { evidence, recentPosts: recent.map((r) => ({ ...r, content: r.content.slice(0, 200) })) },
    task: `Act as marketing director and write a ${period} plan. Use only the evidence supplied. Mark an insight "measured" only if its evidence quotes a figure from the input; everything else is "estimate". null means the figure is unknown: say so, never treat it as zero. Each action needs a reason, a metric to judge it by, and dueInDays from today (0 to ${period === "weekly" ? 7 : 30}).`,
  });
  return prisma.marketingPlan.create({ data: { workspaceId, period, startsAt: startOfWeek(), evidence: json(evidence), plan: json(plan), createdById: actor.user.id } });
}
