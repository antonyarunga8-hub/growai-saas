import { prisma } from "./prisma";
import { DAY, isoDay, localParts, startOfWeek, utcDay } from "./dates";
import { forecast, type Forecast } from "./forecast";

export interface Recommendation { title: string; because: string; basis: "measured" | "setup"; measureBy: string; href: string }
const sum = (v: (number | null | undefined)[]) => v.some((x) => x != null) ? v.reduce<number>((a, b) => a + (b ?? 0), 0) : null;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Every figure is counted from stored records. Missing data stays null and is shown as missing, never as zero. */
export async function overview(workspaceId: string, start: Date, end: Date) {
  // Snapshot dates have no time of day, so they compare with "lte": "lt now" would drop today.
  const inRange = { gte: start, lt: end };
  const previous = { gte: new Date(2 * start.getTime() - end.getTime()), lt: start };
  const workspace = await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
  const [snapshots, posts, previousPosts, events, orders, previousRevenue, newContacts, orderCount, history] = await Promise.all([
    prisma.metricSnapshot.findMany({ where: { workspaceId, date: { gte: start, lte: end } }, orderBy: { date: "asc" } }),
    prisma.scheduledPost.findMany({ where: { workspaceId, status: "published", publishedAt: inRange }, include: { metric: true, contentItem: { select: { format: true } } }, orderBy: { publishedAt: "asc" } }),
    prisma.scheduledPost.count({ where: { workspaceId, status: "published", publishedAt: previous } }),
    prisma.pageEvent.groupBy({ by: ["surface", "type"], where: { workspaceId, createdAt: inRange }, _count: true }),
    prisma.order.findMany({ where: { workspaceId, paidAt: inRange, status: { in: ["paid", "fulfilled"] } }, select: { amountCents: true, paidAt: true, source: true } }),
    prisma.order.aggregate({ _sum: { amountCents: true }, where: { workspaceId, paidAt: previous, status: { in: ["paid", "fulfilled"] } } }),
    prisma.contact.count({ where: { workspaceId, createdAt: inRange } }),
    prisma.order.count({ where: { workspaceId, createdAt: inRange } }),
    prisma.metricSnapshot.findMany({ where: { workspaceId, followers: { not: null }, date: { gte: new Date(end.getTime() - 180 * DAY), lte: end } }, orderBy: { date: "asc" }, select: { platform: true, date: true, followers: true } }),
  ]);

  const platforms = [...new Set(snapshots.map((s) => s.platform))].map((platform) => {
    const rows = snapshots.filter((s) => s.platform === platform);
    const counted = rows.filter((r) => r.followers != null);
    const [first, last] = [counted[0]?.followers ?? null, counted.at(-1)?.followers ?? null];
    const engagements = sum(rows.map((r) => r.engagements)), reach = sum(rows.map((r) => r.reach));
    const estimate: Forecast | null = forecast(history.filter((h) => h.platform === platform).map((h) => ({ day: h.date.getTime() / DAY, value: h.followers! })));
    return {
      platform, followers: last, followersGained: first != null && last != null && counted.length > 1 ? last - first : null,
      reach, impressions: sum(rows.map((r) => r.impressions)), engagements, engagementRate: engagements != null && reach ? Math.round((engagements / reach) * 1000) / 10 : null,
      profileVisits: sum(rows.map((r) => r.profileVisits)), watchMinutes: sum(rows.map((r) => r.watchMinutes)),
      retentionPct: rows.filter((r) => r.retentionPct != null).at(-1)?.retentionPct ?? null,
      sources: [...new Set(rows.map((r) => r.source))], series: rows.map((r) => ({ date: isoDay(r.date), followers: r.followers, reach: r.reach, engagements: r.engagements })), forecast: estimate,
    };
  });

  const weeks: { week: string; published: number }[] = [];
  for (let w = startOfWeek(start); w < end; w = new Date(w.getTime() + 7 * DAY)) {
    weeks.push({ week: isoDay(w), published: posts.filter((p) => p.publishedAt! >= w && p.publishedAt!.getTime() < w.getTime() + 7 * DAY).length });
  }
  const measured = posts.filter((p) => p.metric).map((p) => {
    const m = p.metric!;
    return { id: p.id, title: p.title ?? p.content.slice(0, 80), platform: p.platform, format: p.contentItem?.format ?? null, publishedAt: p.publishedAt!, url: p.externalUrl, reach: m.reach ?? m.impressions, engagements: sum([m.likes, m.comments, m.shares, m.saves, m.clicks]) ?? 0, source: m.source };
  });
  const average = <T extends { engagements: number }>(rows: T[], key: (r: T) => string | null) => {
    const groups = new Map<string, T[]>();
    for (const r of rows) { const k = key(r); if (k) groups.set(k, [...(groups.get(k) ?? []), r]); }
    return [...groups].map(([label, g]) => ({ label, posts: g.length, avgEngagements: Math.round(g.reduce((s, r) => s + r.engagements, 0) / g.length) })).sort((a, b) => b.avgEngagements - a.avgEngagements);
  };
  const count = (surface: string | null, type: string) => events.filter((e) => (!surface || e.surface === surface) && e.type === type).reduce((s, e) => s + e._count, 0);
  const [views, clicks, leads] = [count(null, "view"), count(null, "click"), count(null, "lead")];

  return {
    range: { start: isoDay(start), end: isoDay(end) }, currency: workspace.currency, platforms,
    publishing: { published: posts.length, previous: previousPosts, weeklyTarget: workspace.weeklyPosts, weeks, weeksOnTarget: weeks.filter((w) => w.published >= workspace.weeklyPosts).length },
    content: {
      measuredPosts: measured.length, top: [...measured].sort((a, b) => b.engagements - a.engagements).slice(0, 10),
      byPlatform: average(measured, (r) => r.platform), byFormat: average(measured, (r) => r.format),
      byTime: average(measured, (r) => { const p = localParts(r.publishedAt, workspace.timezone); return `${WEEKDAYS[p.weekday]} ${p.hour < 12 ? "morning" : p.hour < 17 ? "afternoon" : "evening"}`; }),
    },
    funnel: { views, clicks, leads, orders: orderCount, clickRate: views ? Math.round((clicks / views) * 1000) / 10 : null, leadRate: views ? Math.round((leads / views) * 1000) / 10 : null },
    crm: { newContacts },
    revenue: { cents: orders.reduce((s, o) => s + o.amountCents, 0), previousCents: previousRevenue._sum.amountCents ?? 0, orders: orders.length, series: orders.map((o) => ({ date: isoDay(o.paidAt!), cents: o.amountCents })), bySource: [...new Set(orders.map((o) => o.source))].map((source) => ({ source, cents: orders.filter((o) => o.source === source).reduce((s, o) => s + o.amountCents, 0) })) },
  };
}
export type Overview = Awaited<ReturnType<typeof overview>>;

/** Rules over measured data. Each states its evidence and how to tell whether acting on it worked. */
export async function recommendations(workspaceId: string, o: Overview): Promise<Recommendation[]> {
  const out: Recommendation[] = [];
  const [accounts, staleLeads, failed, bio, upcoming] = await Promise.all([
    prisma.socialAccount.findMany({ where: { workspaceId } }),
    prisma.contact.count({ where: { workspaceId, stage: "lead", createdAt: { lt: new Date(Date.now() - 3 * DAY) }, lastContactedAt: null } }),
    prisma.scheduledPost.count({ where: { workspaceId, status: "failed" } }),
    prisma.bioPage.findUnique({ where: { workspaceId }, include: { _count: { select: { links: true } } } }),
    prisma.scheduledPost.count({ where: { workspaceId, status: "scheduled", scheduledAt: { gte: new Date(), lt: new Date(Date.now() + 7 * DAY) } } }),
  ]);
  const add = (title: string, because: string, measureBy: string, href: string, basis: Recommendation["basis"] = "measured") => out.push({ title, because, measureBy, href, basis });
  const broken = accounts.filter((a) => a.status !== "connected");
  if (broken.length) add(`Reconnect ${broken.map((a) => `${a.platform} (${a.handle})`).join(", ")}`, "Automatic publishing and metrics are paused until access is restored.", "Account status returns to connected", "/dashboard/social");
  if (failed) add(`Resolve ${failed} failed ${failed === 1 ? "post" : "posts"}`, "These did not reach your audience.", "No failed posts in the calendar", "/dashboard/calendar");
  if (staleLeads) add(`Reply to ${staleLeads} waiting ${staleLeads === 1 ? "lead" : "leads"}`, "They arrived over three days ago and no contact has been logged.", "Leads moved to prospect or customer", "/dashboard/crm/sales?view=leads");
  if (upcoming < o.publishing.weeklyTarget) add(`Schedule ${o.publishing.weeklyTarget - upcoming} more ${o.publishing.weeklyTarget - upcoming === 1 ? "post" : "posts"} for the next 7 days`, `You have ${upcoming} scheduled against a weekly target of ${o.publishing.weeklyTarget}.`, "Weeks on target", "/dashboard/calendar");
  const best = o.content.byTime.filter((t) => t.posts >= 3);
  if (o.content.measuredPosts >= 10 && best.length >= 2 && best[0].avgEngagements > best[1].avgEngagements) add(`Test more posts on ${best[0].label}`, `Your ${best[0].posts} posts then averaged ${best[0].avgEngagements} engagements, against ${best[1].avgEngagements} for the next best slot.`, "Average engagements per post over the next 4 weeks", "/dashboard/analytics");
  const formats = o.content.byFormat.filter((t) => t.posts >= 3);
  if (formats.length >= 2) add(`Make more ${formats[0].label} content`, `It averages ${formats[0].avgEngagements} engagements per post across ${formats[0].posts} posts.`, "Average engagements by format", "/dashboard/studio");
  if (o.funnel.views >= 50 && (o.funnel.clickRate ?? 0) < 15) add("Shorten your bio page", `${o.funnel.clickRate}% of ${o.funnel.views} views led to a click. Fewer, clearer links are worth testing.`, "Bio page click rate", "/dashboard/bio");
  if (!bio?._count.links) add("Publish your bio page", "You have no public page that turns profile visits into clicks and leads.", "Bio page views and leads", "/dashboard/bio", "setup");
  if (!accounts.length) add("Connect a social account", "Without one, growth figures have to be entered by hand.", "Daily metrics appear in Analytics", "/dashboard/social", "setup");
  if (!o.platforms.length) add("Record your current audience numbers", "Trends and forecasts need a starting point.", "Follower history in Analytics", "/dashboard/analytics", "setup");
  return out.slice(0, 6);
}

export async function objectiveProgress(o: { workspaceId: string; metric: string; target: number; startsAt: Date; endsAt: Date }) {
  const { workspaceId } = o;
  const range = { gte: o.startsAt, lte: new Date(Math.min(o.endsAt.getTime() + DAY, Date.now())) };
  const paid = { workspaceId, paidAt: range, status: { in: ["paid", "fulfilled"] } };
  let value: number | null;
  switch (o.metric) {
    case "posts_published": value = await prisma.scheduledPost.count({ where: { workspaceId, status: "published", publishedAt: range } }); break;
    case "leads": value = await prisma.contact.count({ where: { workspaceId, createdAt: range } }); break;
    case "orders": value = await prisma.order.count({ where: paid }); break;
    case "revenue": value = Math.round(((await prisma.order.aggregate({ _sum: { amountCents: true }, where: paid }))._sum.amountCents ?? 0) / 100); break;
    case "engagements": value = (await prisma.metricSnapshot.aggregate({ _sum: { engagements: true }, where: { workspaceId, date: range } }))._sum.engagements; break;
    default: {
      const rows = await prisma.metricSnapshot.findMany({ where: { workspaceId, date: range, followers: { not: null } }, orderBy: { date: "asc" } });
      const platforms = [...new Set(rows.map((r) => r.platform))];
      value = platforms.length ? platforms.reduce((s, p) => { const r = rows.filter((x) => x.platform === p); return s + r.at(-1)!.followers! - r[0].followers!; }, 0) : null;
    }
  }
  const elapsed = Math.min(1, Math.max(0, (Date.now() - o.startsAt.getTime()) / Math.max(DAY, o.endsAt.getTime() - o.startsAt.getTime())));
  return { value, percent: value === null ? null : Math.max(0, Math.round((value / o.target) * 100)), elapsedPercent: Math.round(elapsed * 100) };
}

export async function recordMetrics(workspaceId: string, platform: string, date: Date, source: "api" | "manual" | "csv", values: Record<string, number | undefined>, socialAccountId?: string) {
  const data = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));
  if (!Object.keys(data).length) return null;
  const key = { workspaceId, platform, date: utcDay(date) };
  return prisma.metricSnapshot.upsert({ where: { workspaceId_platform_date: key }, create: { ...key, ...data, source, socialAccountId }, update: { ...data, source, socialAccountId } });
}
