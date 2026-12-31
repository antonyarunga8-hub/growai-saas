import type { Workspace } from "@prisma/client";
import { prisma } from "../prisma";
import { objectiveProgress, overview } from "../analytics";
import { DAY, isoDay, utcDay } from "../dates";
import { dayStart, quarterEnd, weekOf } from "../quarter";
import { ADAPTERS } from "../social/adapters";
import type { Platform } from "../platforms";
import { ROLES, type Capability, type EvidenceKind, type IdKind } from "./team";

const cut = (t: string | null | undefined, n: number) => (t ? t.slice(0, n) : t);
export interface Scope { quarterId?: string; week?: number }

/** Real records only. People's names and contact details are left out unless the job is to answer them. */
export async function gather(workspace: Workspace, cap: Capability, scope: Scope) {
  const workspaceId = workspace.id, now = new Date();
  const ids: Partial<Record<IdKind, string[]>> = {};
  const quarter = await prisma.marketingQuarter.findFirst({ where: { workspaceId, ...(scope.quarterId ? { id: scope.quarterId } : { status: "active" }) }, orderBy: { startsAt: "desc" }, include: { pillars: true, channels: true } });
  const sources: Record<EvidenceKind, () => Promise<Record<string, unknown>>> = {
    results: async () => { const d = await overview(workspaceId, new Date(utcDay(now).getTime() - 60 * DAY), now); return { results: { period: "last 60 days", publishing: d.publishing, funnel: d.funnel, revenueCents: d.revenue.cents, newContacts: d.crm.newContacts, platforms: d.platforms.map(({ series: _s, ...p }) => p), content: { ...d.content, top: d.content.top.slice(0, 5) } } }; },
    objectives: async () => ({ objectives: await Promise.all((await prisma.objective.findMany({ where: { workspaceId, endsAt: { gte: now } }, take: 10 })).map(async (x) => ({ title: x.title, metric: x.metric, target: x.target, endsAt: isoDay(x.endsAt), ...(await objectiveProgress(x)) }))) }),
    campaigns: async () => {
      const rows = await prisma.campaign.findMany({ where: { workspaceId, status: { in: ["planning", "active", "paused"] } }, orderBy: { updatedAt: "desc" }, take: 12, include: { posts: { select: { status: true, metric: true } }, orders: { select: { amountCents: true, status: true } } } });
      ids.campaigns = rows.map((c) => c.id);
      return { campaigns: rows.map((c) => ({ id: c.id, name: c.name, status: c.status, objective: c.objective, brief: cut(c.brief, 800), budget: c.budgetCents / 100, spent: c.spentCents / 100, kpiMetric: c.kpiMetric, kpiTarget: c.kpiTarget, startsAt: c.startsAt && isoDay(c.startsAt), endsAt: c.endsAt && isoDay(c.endsAt), postsPublished: c.posts.filter((p) => p.status === "published").length, postsMeasured: c.posts.filter((p) => p.metric).length, paidOrders: c.orders.filter((x) => ["paid", "fulfilled"].includes(x.status)).length, revenueCents: c.orders.filter((x) => ["paid", "fulfilled"].includes(x.status)).reduce((t, x) => t + x.amountCents, 0) })) };
    },
    plan: async () => {
      if (!quarter) return { plan: null };
      ids.quarters = [quarter.id];
      return { plan: { id: quarter.id, name: quarter.name, goal: quarter.goal, summary: cut(quarter.summary, 1500), startsAt: isoDay(quarter.startsAt), currentWeek: weekOf(quarter, now, workspace.timezone) + 1, budget: quarter.budgetCents / 100, pillars: quarter.pillars.map((p) => ({ name: p.name, purpose: p.purpose, weight: p.weight })), channels: quarter.channels.map((c) => ({ platform: c.platform, objective: c.objective, postsPerWeek: c.postsPerWeek, formats: c.formats })) }, platformsUsed: workspace.platforms, weeklyPostTarget: workspace.weeklyPosts };
    },
    briefs: async () => {
      if (!quarter) return { briefs: [] };
      const from = new Date(quarter.startsAt.getTime() + (scope.week ?? Math.max(0, weekOf(quarter, now, workspace.timezone))) * 7 * DAY);
      const to = new Date(Math.min(from.getTime() + 7 * DAY, quarterEnd(quarter).getTime()));
      const rows = await prisma.contentBrief.findMany({ where: { quarterId: quarter.id, plannedFor: { gte: dayStart(from, workspace.timezone), lt: dayStart(to, workspace.timezone) }, contentItemId: null, caption: null }, orderBy: { plannedFor: "asc" }, take: 25, include: { pillar: true, campaign: { select: { name: true } }, segment: { select: { name: true, description: true } } } });
      ids.briefs = rows.map((b) => b.id);
      const recent = await prisma.contentBrief.findMany({ where: { quarterId: quarter.id, caption: { not: null } }, orderBy: { plannedFor: "desc" }, take: 30, select: { title: true } });
      return { briefs: rows.map((b) => ({ id: b.id, date: isoDay(b.plannedFor), platform: b.platform, format: b.format, pillar: b.pillar?.name, pillarPurpose: b.pillar?.purpose, campaign: b.campaign?.name, audience: b.segment, notes: cut(b.brief, 500) })), titlesAlreadyUsed: recent.map((r) => r.title) };
    },
    content: async () => {
      const rows = await prisma.contentItem.findMany({ where: { workspaceId, status: { not: "archived" } }, orderBy: { updatedAt: "desc" }, take: 20, include: { posts: { select: { status: true } } } });
      const approved = rows.filter((c) => c.status === "approved" && c.platform && c.body.trim() && !c.posts.length);
      ids.content = approved.map((c) => c.id);
      const shape = (c: (typeof rows)[number]) => ({ id: c.id, title: c.title, platform: c.platform, format: c.format, status: c.status, body: cut(c.body, 600) });
      return { content: rows.map(shape), approvedContent: approved.map(shape) };
    },
    conversations: async () => {
      const rows = await prisma.conversation.findMany({ where: { workspaceId, status: "open", socialAccount: { accessTokenEnc: { not: null } } }, orderBy: { lastMessageAt: "desc" }, take: 15, include: { messages: { where: { direction: { not: "note" } }, orderBy: { sentAt: "desc" }, take: 6 } } });
      const answerable = rows.filter((c) => ADAPTERS[c.platform as Platform]?.reply);
      ids.conversations = answerable.map((c) => c.id);
      return { conversations: answerable.map((c) => ({ id: c.id, platform: c.platform, subject: c.subject, sentiment: c.sentiment, messages: c.messages.reverse().map((m) => ({ from: m.direction === "in" ? "audience" : "us", text: cut(m.body, 800) })) })) };
    },
    audience: async () => {
      const [stages, loyalty, segments, sources] = await Promise.all([prisma.contact.groupBy({ by: ["stage"], where: { workspaceId }, _count: true }), prisma.contact.groupBy({ by: ["loyalty"], where: { workspaceId }, _count: true }), prisma.segment.findMany({ where: { workspaceId }, select: { name: true, description: true }, take: 20 }), prisma.contact.groupBy({ by: ["source"], where: { workspaceId }, _count: true, orderBy: { _count: { source: "desc" } }, take: 8 })]);
      return { audience: { description: workspace.audience, contactsByStage: stages.map((x) => ({ stage: x.stage, count: x._count })), contactsByLoyalty: loyalty.map((x) => ({ loyalty: x.loyalty, count: x._count })), topSources: sources.map((x) => ({ source: x.source, count: x._count })), segments } };
    },
    partnerships: async () => {
      const [deals, companies, creators] = await Promise.all([
        prisma.deal.findMany({ where: { workspaceId, pipeline: { in: ["PARTNERSHIP", "INFLUENCER"] } }, orderBy: { updatedAt: "desc" }, take: 25, include: { company: { select: { name: true } }, contact: { select: { name: true } } } }),
        prisma.company.findMany({ where: { workspaceId, kind: { in: ["BRAND", "PARTNER"] } }, select: { name: true, industry: true, status: true }, take: 25 }),
        prisma.contact.findMany({ where: { workspaceId, kind: { in: ["influencer", "creator"] } }, select: { name: true, platform: true, audienceSize: true, rateCents: true }, take: 25 }),
      ]);
      return { partnerships: { deals: deals.map((d) => ({ title: d.title, pipeline: d.pipeline, stage: d.stage, value: d.valueCents / 100, with: d.company?.name ?? d.contact?.name, daysSinceUpdate: Math.floor((now.getTime() - d.updatedAt.getTime()) / DAY), terms: cut(d.terms, 400) })), companies, creators } };
    },
    competitors: async () => ({ competitors: (await prisma.competitor.findMany({ where: { workspaceId }, take: 8, include: { snapshots: { orderBy: { date: "desc" }, take: 1 } } })).map((c) => ({ name: c.name, platform: c.platform, positioning: cut(c.positioning, 400), latest: c.snapshots[0] && { date: isoDay(c.snapshots[0].date), followers: c.snapshots[0].followers, topContent: c.snapshots[0].topContent } })) }),
    team: async () => {
      const off = (await prisma.agentSetting.findMany({ where: { workspaceId, enabled: false } })).map((x) => x.role);
      const recent = await prisma.agentTask.findMany({ where: { workspaceId, createdAt: { gte: new Date(now.getTime() - 14 * DAY) } }, orderBy: { createdAt: "desc" }, take: 20, select: { role: true, title: true, status: true } });
      return { team: ROLES.filter((r) => r.key !== "director" && !off.includes(r.key)).map((r) => ({ role: r.key, name: r.name, capabilities: r.capabilities.map((c) => ({ capability: c.key, does: c.description })) })), recentWork: recent };
    },
  };
  const parts: Record<string, unknown>[] = [];
  for (const kind of cap.evidence) parts.push(await sources[kind]());
  return { data: Object.assign({}, ...parts) as Record<string, unknown>, ids, quarter };
}
