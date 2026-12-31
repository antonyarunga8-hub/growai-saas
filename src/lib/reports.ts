import { prisma, json } from "./prisma";
import { ApiError, notFound } from "./errors";
import { overview, recommendations, objectiveProgress, type Recommendation } from "./analytics";
import { DAY, isoDay, utcDay } from "./dates";

export const REPORT_TYPES = ["weekly", "monthly", "campaign", "content", "audience", "engagement", "monetization", "crm", "agency"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];
export type Cell = string | number | null;
export interface ReportData {
  currency: string;
  metrics: { label: string; value: number | null; previous?: number | null; unit?: "money" | "percent" }[];
  tables: { title: string; columns: string[]; rows: Cell[][] }[];
  chart?: { title: string; points: { label: string; value: number }[] };
  recommendations: Recommendation[];
}

export async function buildReport(workspaceId: string, type: ReportType, end = new Date(), options: { campaignId?: string; viewerId?: string; days?: number } = {}) {
  const days = options.days ?? (type === "weekly" ? 7 : 30);
  const start = new Date(utcDay(end).getTime() - days * DAY);
  const [o, workspace] = await Promise.all([overview(workspaceId, start, end), prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } })]);
  const m = (label: string, value: number | null, previous?: number | null, unit?: "money" | "percent") => ({ label, value, previous, unit });
  const gained = o.platforms.some((p) => p.followersGained != null) ? o.platforms.reduce((s, p) => s + (p.followersGained ?? 0), 0) : null;
  const audience = { title: "Audience by platform", columns: ["Platform", "Followers", "Change", "Source"], rows: o.platforms.map((p): Cell[] => [p.platform, p.followers, p.followersGained, p.sources.join(", ")]) };
  const engagement = { title: "Engagement by platform", columns: ["Platform", "Reach", "Impressions", "Engagements", "Rate %"], rows: o.platforms.map((p): Cell[] => [p.platform, p.reach, p.impressions, p.engagements, p.engagementRate]) };
  const top = { title: "Best-performing posts", columns: ["Post", "Platform", "Reach", "Engagements"], rows: o.content.top.map((p): Cell[] => [p.title, p.platform, p.reach, p.engagements]) };
  const posting = { title: "Posts published per week", points: o.publishing.weeks.map((w) => ({ label: w.week, value: w.published })) };
  const revenue = m("Revenue", o.revenue.cents, o.revenue.previousCents, "money");
  const data: ReportData = { currency: workspace.currency, metrics: [], tables: [], recommendations: await recommendations(workspaceId, o) };

  switch (type) {
    case "weekly": case "monthly": {
      data.metrics = [m("Posts published", o.publishing.published, o.publishing.previous), m("Followers gained", gained), m("New contacts", o.crm.newContacts), m("Page clicks", o.funnel.clicks), revenue];
      const objectives = await prisma.objective.findMany({ where: { workspaceId, startsAt: { lt: end }, endsAt: { gte: start } } });
      const progress = await Promise.all(objectives.map(objectiveProgress));
      data.tables = [{ title: "Objectives", columns: ["Objective", "Progress", "Target", "Complete %"], rows: objectives.map((x, i) => [x.title, progress[i].value, x.target, progress[i].percent]) }, audience, top];
      data.chart = posting; break;
    }
    case "content":
      data.metrics = [m("Posts published", o.publishing.published, o.publishing.previous), m("Weeks on target", o.publishing.weeksOnTarget), m("Posts with metrics", o.content.measuredPosts)];
      data.tables = [top, { title: "By format", columns: ["Format", "Posts", "Average engagements"], rows: o.content.byFormat.map((f) => [f.label, f.posts, f.avgEngagements]) }, { title: "By posting time", columns: ["Time", "Posts", "Average engagements"], rows: o.content.byTime.map((f) => [f.label, f.posts, f.avgEngagements]) }];
      data.chart = posting; break;
    case "audience": data.metrics = [m("Followers gained", gained), m("New contacts", o.crm.newContacts)]; data.tables = [audience]; break;
    case "engagement": data.metrics = [m("Page views", o.funnel.views), m("Click rate", o.funnel.clickRate, undefined, "percent"), m("Posts with metrics", o.content.measuredPosts)]; data.tables = [engagement, top]; break;
    case "monetization": {
      const affiliates = await prisma.affiliateLink.findMany({ where: { workspaceId }, include: { orders: { where: { paidAt: { gte: start, lt: end }, status: { in: ["paid", "fulfilled"] } } } } });
      data.metrics = [revenue, m("Paid orders", o.revenue.orders), m("Page views", o.funnel.views), m("Leads", o.funnel.leads), m("Lead rate", o.funnel.leadRate, undefined, "percent")];
      data.tables = [{ title: "Revenue by source", columns: ["Source", "Revenue"], rows: o.revenue.bySource.map((r) => [r.source, r.cents / 100]) }, { title: "Affiliate commissions", columns: ["Partner", "Paid orders", "Sales", "Commission due"], rows: affiliates.map((a) => { const sales = a.orders.reduce((s, x) => s + x.amountCents, 0); return [a.name, a.orders.length, sales / 100, Math.round((sales * a.commissionBps) / 10_000) / 100]; }) }];
      break;
    }
    case "crm": {
      const deals = await prisma.deal.groupBy({ by: ["pipeline", "stage"], where: { workspaceId }, _count: true, _sum: { valueCents: true } });
      const closed = await prisma.deal.groupBy({ by: ["stage"], where: { workspaceId, closedAt: { gte: start, lt: end } }, _count: true });
      const won = closed.find((c) => c.stage === "won")?._count ?? 0, lost = closed.find((c) => c.stage === "lost")?._count ?? 0;
      const contacts = await prisma.contact.groupBy({ by: ["stage"], where: { workspaceId }, _count: true });
      data.metrics = [m("New contacts", o.crm.newContacts), m("Deals won", won), m("Win rate", won + lost ? Math.round((won / (won + lost)) * 100) : null, undefined, "percent")];
      data.tables = [{ title: "Pipeline", columns: ["Pipeline", "Stage", "Deals", "Value"], rows: deals.map((d) => [d.pipeline.toLowerCase(), d.stage, d._count, (d._sum.valueCents ?? 0) / 100]) }, { title: "Contacts by stage", columns: ["Stage", "Contacts"], rows: contacts.map((c) => [c.stage, c._count]) }];
      break;
    }
    case "campaign": {
      const c = await prisma.campaign.findFirst({ where: { id: options.campaignId ?? "", workspaceId }, include: { posts: { include: { metric: true } }, deliverables: true, deals: true, orders: true } });
      if (!c) throw notFound("Campaign");
      const paid = c.orders.filter((x) => ["paid", "fulfilled"].includes(x.status)).reduce((s, x) => s + x.amountCents, 0);
      data.metrics = [m("Posts published", c.posts.filter((p) => p.status === "published").length), m("Deliverables done", c.deliverables.filter((d) => ["approved", "delivered"].includes(d.status)).length), m("Budget", c.budgetCents, undefined, "money"), m("Spent", c.spentCents, undefined, "money"), m("Order revenue", paid, undefined, "money"), m("Return on spend", c.spentCents ? Math.round((paid / c.spentCents) * 100) : null, undefined, "percent")];
      data.tables = [{ title: "Deliverables", columns: ["Deliverable", "Status", "Due"], rows: c.deliverables.map((d) => [d.title, d.status, d.dueAt && isoDay(d.dueAt)]) }, { title: "Posts", columns: ["Post", "Platform", "Status", "Likes", "Comments"], rows: c.posts.map((p) => [p.title ?? p.content.slice(0, 60), p.platform, p.status, p.metric?.likes ?? null, p.metric?.comments ?? null]) }];
      break;
    }
    case "agency": {
      if (!options.viewerId) throw new ApiError(400, "Agency reports are created on demand", "invalid");
      // Only workspaces this person personally administers.
      const mine = await prisma.membership.findMany({ where: { userId: options.viewerId, role: { in: ["OWNER", "ADMIN"] } }, include: { workspace: true } });
      const rows = await Promise.all(mine.map(async ({ workspace: w }) => { const x = await overview(w.id, start, end); return [w.name, x.publishing.published, x.publishing.weeksOnTarget, x.crm.newContacts, `${(x.revenue.cents / 100).toFixed(2)} ${w.currency}`] as Cell[]; }));
      data.metrics = [m("Workspaces", mine.length), m("Posts published", rows.reduce((s, r) => s + Number(r[1]), 0))];
      data.tables = [{ title: "Client workspaces", columns: ["Workspace", "Posts", "Weeks on target", "New contacts", "Revenue"], rows }];
    }
  }
  return { start, end, data, title: `${type[0].toUpperCase()}${type.slice(1)} report, ${isoDay(start)} to ${isoDay(end)}` };
}

export async function saveReport(workspaceId: string, type: ReportType, createdById?: string, options: Parameters<typeof buildReport>[3] = {}) {
  const r = await buildReport(workspaceId, type, new Date(), options);
  return prisma.report.create({ data: { workspaceId, type, title: r.title, periodStart: r.start, periodEnd: r.end, data: json(r.data), createdById } });
}
