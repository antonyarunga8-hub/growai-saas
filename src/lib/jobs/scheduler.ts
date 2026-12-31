import { prisma } from "../prisma";
import { DAY, isoDay, startOfWeek, utcDay } from "../dates";
import { emitEvent } from "../automation/events";
import { ADAPTERS, publicStatsAvailable } from "../social/adapters";
import type { Platform } from "../platforms";
import { notifyWorkspace } from "../notify";
import { reviewsDue } from "../quarter";
import { flagEnabled } from "../flags";
import { claimJobs, enqueue, releaseStalledJobs, runJob } from "./queue";
import { HANDLERS } from "./handlers";

/**
 * Turns "due now" rows into jobs. Every job has a dedupe key derived from what it is for, so running
 * this twice, or on two servers at once, changes nothing.
 */
export async function tick(now = new Date()) {
  await releaseStalledJobs();
  const soon = new Date(now.getTime() + DAY);
  const today = isoDay(now);
  const autoPublishing = await flagEnabled("auto_publishing");
  const [due, upcoming, tasks, followUps, accounts, competitors, campaigns] = await Promise.all([
    prisma.scheduledPost.findMany({ where: { status: "scheduled", scheduledAt: { lte: now }, ...(!autoPublishing && { mode: "reminder" }) }, select: { id: true, scheduledAt: true }, take: 500 }),
    prisma.scheduledPost.findMany({ where: { status: "scheduled", reminderMinutes: { not: null }, scheduledAt: { gt: now, lte: new Date(now.getTime() + 7 * DAY) } }, select: { id: true, scheduledAt: true, reminderMinutes: true }, take: 1000 }),
    prisma.task.findMany({ where: { status: "open", remindAt: { lte: now, gt: new Date(now.getTime() - DAY) } }, select: { id: true, remindAt: true } }),
    prisma.conversation.findMany({ where: { status: { not: "closed" }, followUpAt: { lte: now, gt: new Date(now.getTime() - DAY) } }, select: { id: true, followUpAt: true } }),
    prisma.socialAccount.findMany({ where: { status: { in: ["connected", "error"] } }, select: { id: true, platform: true } }),
    prisma.competitor.findMany({ where: { platform: "YouTube" }, select: { id: true, platform: true } }),
    prisma.campaign.findMany({ where: { status: "active", endsAt: { gte: now, lte: new Date(now.getTime() + 3 * DAY) } } }),
  ]);
  for (const p of due) await enqueue("publish_post", { postId: p.id }, { dedupeKey: `publish:${p.id}:${p.scheduledAt.getTime()}` });
  for (const p of upcoming) if (p.scheduledAt.getTime() - p.reminderMinutes! * 60_000 <= now.getTime()) await enqueue("post_reminder", { kind: "post", id: p.id }, { dedupeKey: `soon:${p.id}:${p.scheduledAt.getTime()}` });
  for (const t of tasks) await enqueue("post_reminder", { kind: "task", id: t.id }, { dedupeKey: `task:${t.id}:${t.remindAt!.getTime()}` });
  for (const c of followUps) await enqueue("post_reminder", { kind: "conversation", id: c.id }, { dedupeKey: `follow:${c.id}:${c.followUpAt!.getTime()}` });
  for (const a of accounts) {
    await enqueue("sync_account", { accountId: a.id }, { dedupeKey: `sync:${a.id}:${today}`, maxAttempts: 3 });
    if (ADAPTERS[a.platform as Platform]?.comments) await enqueue("sync_inbox", { accountId: a.id }, { dedupeKey: `inbox:${a.id}:${Math.floor(now.getTime() / 1_800_000)}`, maxAttempts: 2 });
  }
  for (const c of competitors) if (publicStatsAvailable(c.platform)) await enqueue("sync_competitor", { competitorId: c.id }, { dedupeKey: `competitor:${c.id}:${today}`, maxAttempts: 3 });
  for (const c of campaigns) {
    const { count } = await prisma.job.createMany({ data: [{ type: "marker", status: "done", finishedAt: now, dedupeKey: `campaign-deadline:${c.id}:${c.endsAt!.getTime()}` }], skipDuplicates: true });
    if (count) await notifyWorkspace(c.workspaceId, { category: "campaign", title: `${c.name} ends on ${isoDay(c.endsAt!)}`, href: "/dashboard/crm/campaigns" });
    await emitEvent(c.workspaceId, "campaign.deadline", `campaign-deadline:${c.id}:${c.endsAt!.getTime()}`, { campaignId: c.id, name: c.name, endsAt: isoDay(c.endsAt!) });
  }
  await (await import("../ai/team-work")).recoverAgentTasks(now);
  for (const { quarter, kind, review } of await reviewsDue(now)) await notifyWorkspace(quarter.workspaceId, { category: "campaign", title: `${kind === "weekly" ? "Weekly" : "Monthly"} review ready: ${quarter.name}`, body: "See what went out, what it did, and note what you will change.", href: `/dashboard/plan?plan=${quarter.id}&tab=reviews`, key: `review:${review.id}` });
  await overdueTasks(now);
  await scheduledTriggers(now);
  if (now.getUTCMinutes() < 5) await cleanup(now);
  await prisma.workerHeartbeat.upsert({ where: { id: "scheduler" }, create: { id: "scheduler", seenAt: now }, update: { seenAt: now } });
  return { due: due.length, until: soon };
}

/** A dated task is late once its day is over. */
async function overdueTasks(now: Date) {
  const workspaces = await prisma.workflow.findMany({ where: { enabled: true, trigger: "task.overdue" }, select: { workspaceId: true }, distinct: ["workspaceId"] });
  for (const { workspaceId } of workspaces) for (const t of await prisma.task.findMany({ where: { workspaceId, status: "open", dueAt: { lt: utcDay(now), gte: new Date(utcDay(now).getTime() - 7 * DAY) } }, take: 200 }))
    await emitEvent(workspaceId, "task.overdue", `overdue:${t.id}:${t.dueAt!.getTime()}`, { taskId: t.id, contactId: t.contactId, title: t.title, dueAt: isoDay(t.dueAt!) });
}

async function scheduledTriggers(now: Date) {
  const workflows = await prisma.workflow.findMany({ where: { enabled: true, trigger: { in: ["schedule.daily", "schedule.weekly", "posting.inconsistent"] } }, select: { workspaceId: true, trigger: true }, distinct: ["workspaceId", "trigger"] });
  const week = startOfWeek(now), day = isoDay(utcDay(now));
  for (const { workspaceId, trigger } of workflows) {
    if (trigger === "schedule.daily") await emitEvent(workspaceId, "schedule.daily", `daily:${day}`, { date: day });
    else if (trigger === "schedule.weekly") { if (now.getUTCDay() === 1) await emitEvent(workspaceId, "schedule.weekly", `weekly:${isoDay(week)}`, { date: day }); }
    else if (now.getTime() - week.getTime() >= 4 * DAY) {
      // From Friday: early enough to still fix the week.
      const { weeklyPosts } = await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
      const published = await prisma.scheduledPost.count({ where: { workspaceId, OR: [{ status: "published", publishedAt: { gte: week } }, { status: "scheduled", scheduledAt: { gte: now, lt: new Date(week.getTime() + 7 * DAY) } }] } });
      if (published < weeklyPosts) await emitEvent(workspaceId, "posting.inconsistent", `inconsistent:${isoDay(week)}`, { published, target: weeklyPosts });
    }
  }
}

/** Retention: operational rows only. Customer data is never removed here. */
async function cleanup(now: Date) {
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  await prisma.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.verificationToken.deleteMany({ where: { expires: { lt: now } } });
  await prisma.apiToken.deleteMany({ where: { kind: { not: "api_key" }, expiresAt: { lt: ago(7) } } });
  await prisma.job.deleteMany({ where: { status: "done", finishedAt: { lt: ago(30) } } });
  await prisma.notification.deleteMany({ where: { readAt: { lt: ago(90) } } });
  await prisma.pageEvent.deleteMany({ where: { createdAt: { lt: ago(400) } } });
}

export async function drain(workerId: string, limit = 10, deadline = Infinity) {
  let ran = 0;
  while (Date.now() < deadline) {
    const jobs = await claimJobs(workerId, limit);
    if (!jobs.length) break;
    await Promise.all(jobs.map((job) => runJob(job, async (payload, j) => {
      const handler = Object.hasOwn(HANDLERS, j.type) ? HANDLERS[j.type as keyof typeof HANDLERS] : null;
      if (!handler) throw new Error(`Unknown job type ${j.type}`);
      await handler(payload, j);
    })));
    ran += jobs.length;
  }
  return ran;
}
