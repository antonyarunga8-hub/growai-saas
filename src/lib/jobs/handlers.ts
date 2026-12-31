import type { Job } from "@prisma/client";
import { prisma, json } from "../prisma";
import { sendEmail, type Email } from "../email";
import { sendPush, type PushJob } from "../push";
import { publishPost } from "../publishing";
import { executeRun } from "../automation/runner";
import { notifyUser, notifyWorkspace } from "../notify";
import { recordMetrics } from "../analytics";
import { ADAPTERS, AuthError, youtubePublicStats } from "../social/adapters";
import { markAccountError, openAccount } from "../social/accounts";
import { syncInbox } from "../inbox";
import type { Platform } from "../platforms";
import { utcDay } from "../dates";
import { PermanentError, type JobType } from "./queue";
import { clearParts } from "../uploads";
import { saveReport, type ReportType } from "../reports";

const last = (job: Job) => job.attempts >= job.maxAttempts;

async function withAccount(accountId: string, work: (a: NonNullable<Awaited<ReturnType<typeof prisma.socialAccount.findUnique>>>) => Promise<unknown>) {
  const account = await prisma.socialAccount.findUnique({ where: { id: accountId } });
  if (!account?.accessTokenEnc) return;
  try {
    await work(account);
    await prisma.socialAccount.update({ where: { id: accountId }, data: { status: "connected", lastError: null, lastSyncedAt: new Date() } });
  } catch (error) {
    await markAccountError(accountId, error);
    if (error instanceof AuthError && account.status === "connected") await notifyWorkspace(account.workspaceId, { category: "publishing", title: `Reconnect ${account.platform}`, body: `${account.handle}: ${error.message}`, href: "/dashboard/social", key: `reconnect:${accountId}:${utcDay().getTime()}` }, ["OWNER", "ADMIN"]);
    throw error;
  }
}

export const HANDLERS: Record<JobType, (payload: never, job: Job) => Promise<void>> = {
  publish_post: ({ postId }: { postId: string }, job) => publishPost(postId, last(job)),
  agent_task: async ({ taskId }: { taskId: string }, job) => (await import("../ai/team-work")).runAgentTask(taskId, last(job)),
  run_workflow: ({ runId }: { runId: string }, job) => executeRun(runId, last(job)),
  clear_upload: async ({ keys }: { keys: string[] }) => { await clearParts(keys); },
  email: async (payload: Email, job) => { await sendEmail({ ...payload, idempotencyKey: job.id }); },
  push: (payload: PushJob) => sendPush(payload),
  generate_report: async (p: { workspaceId: string; type: ReportType }) => { await saveReport(p.workspaceId, p.type); },
  sync_inbox: ({ accountId }: { accountId: string }) => withAccount(accountId, syncInbox),
  post_reminder: async (p: { kind: "post" | "task" | "conversation"; id: string }) => {
    if (p.kind === "post") {
      const post = await prisma.scheduledPost.findUnique({ where: { id: p.id } });
      if (post?.status === "scheduled") await notifyWorkspace(post.workspaceId, { category: "publishing", title: `${post.platform} post goes out soon`, body: post.content.slice(0, 200), href: `/dashboard/calendar?post=${post.id}`, key: `soon:${post.id}:${post.scheduledAt.getTime()}` });
    } else if (p.kind === "task") {
      const task = await prisma.task.findUnique({ where: { id: p.id } });
      if (!task || task.status === "done") return;
      const n = { category: "crm" as const, title: `Reminder: ${task.title}`, href: "/dashboard/crm/creator?view=follow-ups", key: `task:${task.id}:${task.remindAt?.getTime()}`, workspaceId: task.workspaceId };
      await (task.assigneeId ? notifyUser(task.assigneeId, n) : notifyWorkspace(task.workspaceId, n));
    } else {
      const c = await prisma.conversation.findUnique({ where: { id: p.id } });
      if (c && c.status !== "closed") await notifyWorkspace(c.workspaceId, { category: "crm", title: `Follow up with ${c.participant}`, href: `/dashboard/inbox?c=${c.id}` });
    }
  },
  sync_account: ({ accountId }: { accountId: string }) => withAccount(accountId, async (account) => {
    const adapter = ADAPTERS[account.platform as Platform];
    const ref = await openAccount(account);
    if (adapter.metrics) {
      const { followers, ...rest } = await adapter.metrics(ref);
      await recordMetrics(account.workspaceId, account.platform, new Date(), "api", { followers }, account.id);
      // YouTube Analytics reports a complete day three days back; store it on the day it describes.
      if (Object.values(rest).some((v) => v !== undefined)) await recordMetrics(account.workspaceId, account.platform, new Date(Date.now() - 3 * 86_400_000), "api", rest, account.id);
    }
    if (adapter.postStats) {
      const posts = await prisma.scheduledPost.findMany({ where: { socialAccountId: account.id, status: "published", externalId: { not: null }, publishedAt: { gte: new Date(Date.now() - 30 * 86_400_000) } }, take: 50 });
      for (const post of posts) {
        // One post deleted on the platform must not stop the figures of the others.
        const found = await adapter.postStats(ref, post.externalId!).catch((e) => { if (e instanceof PermanentError && !(e instanceof AuthError)) return null; throw e; });
        if (!found) continue;
        const stats = { ...found, source: "api", measuredAt: new Date() };
        await prisma.postMetric.upsert({ where: { postId: post.id }, create: { postId: post.id, ...stats }, update: stats });
      }
    }
  }),
  sync_competitor: async ({ competitorId }: { competitorId: string }) => {
    const c = await prisma.competitor.findUnique({ where: { id: competitorId } });
    if (!c || c.platform !== "YouTube") return;
    const { topContent, ...stats } = await youtubePublicStats(c.handle);
    const data = { ...stats, topContent: json(topContent), source: "api" };
    await prisma.competitorSnapshot.upsert({ where: { competitorId_date: { competitorId, date: utcDay() } }, create: { competitorId, workspaceId: c.workspaceId, date: utcDay(), ...data }, update: data });
  },
};
