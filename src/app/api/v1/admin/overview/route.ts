import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { DAY, utcDay } from "@/lib/dates";
import { aiConfigured } from "@/lib/ai/provider";
import { emailConfigured } from "@/lib/email";
import { billingConfigured } from "@/lib/stripe";
import { s3Configured } from "@/lib/storage";
import { googleConfigured } from "@/lib/auth";
import { PLATFORMS } from "@/lib/platforms";
import { platformCredentials } from "@/lib/social/adapters";

export const GET = route({ staff: "SUPPORT" }, async () => {
  const month = new Date(utcDay().getTime() - 30 * DAY);
  const t0 = performance.now();
  const [db] = await prisma.$queryRaw<{ size: bigint; connections: bigint }[]>`SELECT pg_database_size(current_database()) AS size, (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()) AS connections`;
  const latencyMs = Math.round(performance.now() - t0);
  const [users, signups, plans, workspaces, ai, aiByFeature, aiDaily, unpriced, jobs, oldest, dead, failedPosts, accounts, heartbeat, tickets] = await Promise.all([
    prisma.user.count(), prisma.user.count({ where: { createdAt: { gte: month } } }), prisma.user.groupBy({ by: ["plan"], _count: true }), prisma.workspace.count(),
    prisma.aiUsage.aggregate({ _sum: { costMicros: true, promptTokens: true, completionTokens: true }, _count: true, where: { createdAt: { gte: month } } }),
    prisma.aiUsage.groupBy({ by: ["feature", "status"], _count: true, _sum: { costMicros: true }, _avg: { latencyMs: true }, where: { createdAt: { gte: month } } }),
    prisma.$queryRaw<{ day: Date; cost: bigint; runs: bigint }[]>`SELECT date_trunc('day', "createdAt") AS day, COALESCE(sum("costMicros"), 0)::bigint AS cost, count(*) AS runs FROM "AiUsage" WHERE "createdAt" >= ${month} GROUP BY 1 ORDER BY 1`,
    prisma.aiUsage.count({ where: { createdAt: { gte: month }, status: "success", costMicros: null } }),
    prisma.job.groupBy({ by: ["status"], _count: true }), prisma.job.findFirst({ where: { status: "queued", runAt: { lte: new Date() } }, orderBy: { runAt: "asc" }, select: { runAt: true } }),
    prisma.job.findMany({ where: { status: "dead" }, orderBy: { finishedAt: "desc" }, take: 20, select: { id: true, type: true, lastError: true, attempts: true, finishedAt: true } }),
    prisma.scheduledPost.count({ where: { status: "failed", updatedAt: { gte: month } } }), prisma.socialAccount.groupBy({ by: ["platform", "status"], _count: true }), prisma.workerHeartbeat.findUnique({ where: { id: "scheduler" } }), prisma.supportTicket.count({ where: { status: "open" } }),
  ]);
  return {
    users, signups, plans, workspaces, tickets, failedPosts, accounts,
    ai: { runs: ai._count, costUsd: (ai._sum.costMicros ?? 0) / 1e6, unpricedRuns: unpriced, promptTokens: ai._sum.promptTokens ?? 0, completionTokens: ai._sum.completionTokens ?? 0, byFeature: aiByFeature.map((f) => ({ feature: f.feature, status: f.status, runs: f._count, costUsd: (f._sum.costMicros ?? 0) / 1e6, avgLatencyMs: f._avg.latencyMs && Math.round(f._avg.latencyMs) })), daily: aiDaily.map((d) => ({ day: d.day, costUsd: Number(d.cost) / 1e6, runs: Number(d.runs) })) },
    database: { latencyMs, sizeMb: Math.round(Number(db.size) / 1048576), connections: Number(db.connections) },
    jobs: { byStatus: jobs, waitingSince: oldest?.runAt ?? null, dead, schedulerSeenAt: heartbeat?.seenAt ?? null },
    integrations: [["OpenAI", aiConfigured()], ["Stripe", billingConfigured()], ["Stripe webhook", Boolean(process.env.STRIPE_WEBHOOK_SECRET)], ["Email", emailConfigured()], ["Google sign-in", googleConfigured()], ["Object storage", s3Configured()], ["YouTube public data", Boolean(process.env.YOUTUBE_API_KEY)], ...PLATFORMS.map((p) => [p, Boolean(platformCredentials(p))])].map(([name, configured]) => ({ name, configured })),
  };
});
