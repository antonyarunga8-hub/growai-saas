import type { MarketingQuarter } from "@prisma/client";
import { prisma, json } from "./prisma";
import { ApiError, notFound } from "./errors";
import type { Ctx } from "./context";
import { objectiveProgress, overview } from "./analytics";
import { DAY, fromZonedInput, isoDay, toZonedInput } from "./dates";
import { createPost } from "./publishing";
import type { Platform } from "./platforms";
import { createRecord, getResource } from "./resources/engine";
import { BRIEF_STAGES, withStages } from "./quarter-stage";

export const WEEKS = 13;
export const quarterEnd = (q: { startsAt: Date }) => new Date(q.startsAt.getTime() + WEEKS * 7 * DAY);
/** Plan weeks are calendar weeks on the workspace's own clock; startsAt holds only the date of the first Monday. */
export const weekOf = (q: { startsAt: Date }, at: Date, timeZone: string) => Math.floor((new Date(`${toZonedInput(at, timeZone)}Z`).getTime() - q.startsAt.getTime()) / (7 * DAY));
/** The moment a date begins where the workspace is. */
export const dayStart = (date: Date, timeZone: string) => fromZonedInput(`${isoDay(date)}T00:00`, timeZone);
const zoneOf = async (workspaceId: string) => (await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { timezone: true } })).timezone;

export async function findQuarter(workspaceId: string, id: string) {
  const q = await prisma.marketingQuarter.findFirst({ where: { id, workspaceId } });
  if (!q) throw notFound("Plan");
  return q;
}
async function findBrief(workspaceId: string, id: string) {
  const b = await prisma.contentBrief.findFirst({ where: { id, workspaceId }, include: { contentItem: true, quarter: true } });
  if (!b) throw notFound("Brief");
  return b;
}

export async function quarterDetail(workspaceId: string, id: string) {
  const quarter = await findQuarter(workspaceId, id), tz = await zoneOf(workspaceId);
  const end = quarterEnd(quarter);
  const during = { startsAt: { lt: end }, endsAt: { gte: quarter.startsAt } };
  const [pillars, channels, rows, reviews, campaigns, objectives] = await Promise.all([
    prisma.contentPillar.findMany({ where: { quarterId: id }, orderBy: { createdAt: "asc" } }),
    prisma.channelStrategy.findMany({ where: { quarterId: id }, orderBy: { createdAt: "asc" } }),
    prisma.contentBrief.findMany({ where: { quarterId: id }, orderBy: [{ plannedFor: "asc" }, { id: "asc" }], include: { pillar: { select: { id: true, name: true } }, assignee: { select: { id: true, name: true } }, campaign: { select: { id: true, name: true } } } }),
    prisma.quarterReview.findMany({ where: { quarterId: id }, orderBy: { periodStart: "desc" } }),
    prisma.campaign.findMany({ where: { workspaceId, OR: [during, { briefs: { some: { quarterId: id } } }] }, select: { id: true, name: true, status: true, budgetCents: true, spentCents: true, kpiMetric: true, kpiTarget: true, startsAt: true, endsAt: true } }),
    prisma.objective.findMany({ where: { workspaceId, ...during } }),
  ]);
  const briefs = (await withStages(rows)).map((b) => ({ ...b, week: weekOf(quarter, b.plannedFor, tz) }));
  const stages = Object.fromEntries(BRIEF_STAGES.map((s) => [s, briefs.filter((b) => b.stage === s).length]));
  return {
    quarter: { ...quarter, endsAt: new Date(end.getTime() - DAY) }, currentWeek: weekOf(quarter, new Date(), tz), pillars, channels, briefs, reviews, stages, campaigns,
    objectives: await Promise.all(objectives.map(async (o) => ({ ...o, progress: await objectiveProgress(o) }))),
    budget: { plannedCents: quarter.budgetCents, allocatedCents: campaigns.reduce((s, c) => s + c.budgetCents, 0), spentCents: campaigns.reduce((s, c) => s + c.spentCents, 0) },
  };
}

/** Spreads n posts over a week, avoiding a pile-up on Monday: 1 → Wed, 2 → Tue Fri, 3 → Mon Wed Fri. */
export const spreadDays = (n: number) => Array.from({ length: n }, (_, i) => Math.min(6, Math.floor(((i + 0.5) * (n <= 5 ? 5 : 7)) / n)));

/** Smooth weighted turn-taking, so a pillar with twice the weight comes up twice as often but never in one block. */
export function takeTurns<T extends { weight: number }>(items: T[], count: number) {
  const total = items.reduce((s, i) => s + i.weight, 0), credit = items.map(() => 0);
  return Array.from({ length: items.length ? count : 0 }, () => {
    items.forEach((x, i) => (credit[i] += x.weight));
    const best = credit.indexOf(Math.max(...credit));
    credit[best] -= total;
    return items[best];
  });
}

/** Creates an empty, dated brief for every post the channel strategies call for. Weeks that already have some are left alone. */
export async function layOutBriefs(ctx: Ctx, quarterId: string, fromWeek = 0, toWeek = WEEKS - 1) {
  const q = await findQuarter(ctx.workspace.id, quarterId);
  const [pillars, channels] = await Promise.all([prisma.contentPillar.findMany({ where: { quarterId }, orderBy: { createdAt: "asc" } }), prisma.channelStrategy.findMany({ where: { quarterId }, orderBy: { createdAt: "asc" } })]);
  if (!pillars.length || !channels.length) throw new ApiError(400, "Add at least one pillar and one channel first", "invalid");
  if (channels.reduce((s, c) => s + c.postsPerWeek, 0) > 70) throw new ApiError(400, "That is more than 70 posts a week. Lower the posts per week first.", "invalid");
  const today = Date.now();
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quarter:${quarterId}`}))`;
    const existing = await tx.contentBrief.findMany({ where: { quarterId }, select: { platform: true, plannedFor: true } });
    const slots: { platform: string; format: string | null; plannedFor: Date }[] = [];
    for (let w = Math.max(0, fromWeek); w <= Math.min(WEEKS - 1, toWeek); w++) for (const c of channels) {
      if (existing.some((b) => b.platform === c.platform && weekOf(q, b.plannedFor, ctx.workspace.timezone) === w)) continue;
      spreadDays(c.postsPerWeek).forEach((d, i) => {
        const date = isoDay(new Date(q.startsAt.getTime() + (w * 7 + d) * DAY));
        const plannedFor = fromZonedInput(`${date}T09:00`, ctx.workspace.timezone);
        if (plannedFor.getTime() > today) slots.push({ platform: c.platform, format: c.formats.length ? c.formats[(w * c.postsPerWeek + i) % c.formats.length] : null, plannedFor });
      });
    }
    slots.sort((a, b) => a.plannedFor.getTime() - b.plannedFor.getTime());
    const turns = takeTurns(pillars, slots.length);
    const { count } = await tx.contentBrief.createMany({ data: slots.map((s, i) => ({ ...s, workspaceId: ctx.workspace.id, quarterId, pillarId: turns[i].id, title: `${turns[i].name}: idea needed` })) });
    return { created: count };
  }, { timeout: 30_000 });
}

const hashtagsOf = (s: string | null) => s?.trim() || null;
/** Opens a draft in the content library from a brief, once. */
export async function draftFromBrief(ctx: Ctx, briefId: string) {
  const b = await findBrief(ctx.workspace.id, briefId);
  if (b.contentItem) return b.contentItem;
  const body = [b.caption, b.callToAction].filter(Boolean).join("\n\n");
  const item = await createRecord(getResource("content", ctx, "write"), ctx, { title: b.title, body, platform: b.platform, format: b.format, campaignId: b.campaignId });
  const { count } = await prisma.contentBrief.updateMany({ where: { id: b.id, contentItemId: null }, data: { contentItemId: item.id } });
  if (count) return item;
  await prisma.contentItem.delete({ where: { id: item.id } });
  return (await findBrief(ctx.workspace.id, briefId)).contentItem!;
}

/** Puts the brief's current draft on the calendar. Approval rules are the workspace's own. */
export async function scheduleBrief(ctx: Ctx, briefId: string, o: { scheduledAt?: Date; mode?: "auto" | "reminder"; socialAccountId?: string | null; mediaUrl?: string | null }) {
  const b = await findBrief(ctx.workspace.id, briefId);
  if (!b.contentItem) throw new ApiError(409, "Write the draft first", "invalid_state");
  if (!b.contentItem.body.trim()) throw new ApiError(400, "The draft is still empty", "invalid");
  if (ctx.workspace.requireApproval && !["approved", "published"].includes(b.contentItem.status)) throw new ApiError(409, "This workspace approves content first. Send the draft for review.", "needs_approval");
  if (await prisma.scheduledPost.count({ where: { contentItemId: b.contentItem.id, status: { notIn: ["failed", "draft"] } } })) throw new ApiError(409, "This brief already has a post", "conflict");
  return createPost(ctx, {
    title: b.contentItem.title, content: b.contentItem.body, platform: b.platform as Platform, hashtags: hashtagsOf(b.hashtags), scheduledAt: o.scheduledAt ?? b.plannedFor,
    mode: o.mode, socialAccountId: o.socialAccountId, mediaUrl: o.mediaUrl, campaignId: b.campaignId, contentItemId: b.contentItem.id,
  });
}

/** The same idea on other networks: linked to the same pillar and campaign, a day apart, each with its own draft. */
export async function adaptBrief(ctx: Ctx, briefId: string, platforms: Platform[]) {
  const b = await findBrief(ctx.workspace.id, briefId);
  const { id: _i, createdAt: _c, updatedAt: _u, contentItem: _x, contentItemId: _y, quarter, caption, brief, ...rest } = b;
  const last = quarter && quarterEnd(quarter).getTime() - 1;
  const data = [...new Set(platforms)].filter((p) => p !== b.platform).map((platform, i) => ({
    ...rest, platform, format: null, caption, plannedFor: new Date(Math.min(b.plannedFor.getTime() + (i + 1) * DAY, last ?? Infinity)),
    brief: `Adapted from the ${b.platform} version. Rewrite for ${platform} instead of copying.${brief ? `\n\n${brief}` : ""}`,
  }));
  if (!data.length) throw new ApiError(400, "Choose another platform", "invalid");
  const { count } = await prisma.contentBrief.createMany({ data });
  return { created: count };
}

export interface ReviewData {
  planned: number; published: number; late: number; postsPublished: number; newContacts: number; revenueCents: number; currency: string; engagements: number | null; measuredPosts: number;
  pillars: { name: string; planned: number; published: number; engagements: number | null }[]; platforms: { name: string; planned: number; published: number }[];
}
export async function measure(q: MarketingQuarter, from: Date, to: Date): Promise<ReviewData> {
  const tz = await zoneOf(q.workspaceId), start = dayStart(from, tz), end = dayStart(to, tz);
  const [rows, o] = await Promise.all([
    prisma.contentBrief.findMany({ where: { quarterId: q.id, plannedFor: { gte: start, lt: end } }, include: { pillar: { select: { name: true } }, contentItem: { select: { posts: { where: { status: "published" }, select: { publishedAt: true, metric: true } } } } } }),
    overview(q.workspaceId, start, end),
  ]);
  const briefs = rows.map((r) => {
    const posts = r.contentItem?.posts ?? [], metrics = posts.flatMap((p) => p.metric ?? []);
    return { pillar: r.pillar?.name ?? "No pillar", platform: r.platform, published: posts.length > 0, late: posts.length > 0 && posts[0].publishedAt!.getTime() > r.plannedFor.getTime() + DAY,
      measured: metrics.length, engagements: metrics.reduce((s, m) => s + (m.likes ?? 0) + (m.comments ?? 0) + (m.shares ?? 0) + (m.saves ?? 0) + (m.clicks ?? 0), 0) };
  });
  const group = (key: "pillar" | "platform") => [...new Set(briefs.map((b) => b[key]))].map((name) => { const g = briefs.filter((b) => b[key] === name), known = g.filter((b) => b.measured); return { name, planned: g.length, published: g.filter((b) => b.published).length, engagements: known.length ? known.reduce((s, b) => s + b.engagements, 0) : null }; });
  const known = briefs.filter((b) => b.measured);
  return {
    planned: briefs.length, published: briefs.filter((b) => b.published).length, late: briefs.filter((b) => b.late).length, postsPublished: o.publishing.published, newContacts: o.crm.newContacts, revenueCents: o.revenue.cents, currency: o.currency,
    engagements: known.length ? known.reduce((s, b) => s + b.engagements, 0) : null, measuredPosts: known.length, pillars: group("pillar"), platforms: group("platform").map(({ engagements: _e, ...p }) => p),
  };
}
/** Weekly reviews cover plan weeks; monthly ones cover weeks 1–4, 5–8 and 9–13. Measuring again refreshes the figures and keeps the notes. */
export async function saveReview(q: MarketingQuarter, kind: "weekly" | "monthly", index: number) {
  const months = [[0, 4], [4, 8], [8, WEEKS]], [from, to] = kind === "weekly" ? [index, index + 1] : months[index] ?? [];
  if (from === undefined || from < 0 || to > WEEKS) throw new ApiError(400, "That period is outside the plan", "invalid");
  const periodStart = new Date(q.startsAt.getTime() + from * 7 * DAY), periodEnd = new Date(q.startsAt.getTime() + to * 7 * DAY);
  if (periodStart.getTime() > Date.now()) throw new ApiError(400, "That period has not started yet", "invalid");
  const data = json(await measure(q, periodStart, periodEnd));
  return prisma.quarterReview.upsert({ where: { quarterId_kind_periodStart: { quarterId: q.id, kind, periodStart } }, create: { workspaceId: q.workspaceId, quarterId: q.id, kind, periodStart, periodEnd, data }, update: { data } });
}

/** Called by the scheduler: files the review of the week, and month, that has just ended. */
export async function reviewsDue(now: Date) {
  const active = await prisma.marketingQuarter.findMany({ where: { status: "active", startsAt: { lt: now } }, include: { workspace: { select: { timezone: true } } } });
  const saved = [];
  for (const q of active) {
    const ended = weekOf(q, now, q.workspace.timezone) - 1;
    if (ended < 0 || ended >= WEEKS) continue;
    const due: ["weekly" | "monthly", number][] = [["weekly", ended]];
    if ([3, 7, 12].includes(ended)) due.push(["monthly", [3, 7, 12].indexOf(ended)]);
    for (const [kind, index] of due) {
      const start = new Date(q.startsAt.getTime() + (kind === "weekly" ? index : [0, 4, 8][index]) * 7 * DAY);
      if (await prisma.quarterReview.findUnique({ where: { quarterId_kind_periodStart: { quarterId: q.id, kind, periodStart: start } } })) continue;
      saved.push({ quarter: q, kind, review: await saveReview(q, kind, index) });
    }
  }
  return saved;
}
