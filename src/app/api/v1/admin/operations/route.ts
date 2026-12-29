import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, forbidden, notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";
import { FLAGS } from "@/lib/flags";

export const GET = route({ staff: "SUPPORT" }, async () => {
  const [flags, announcements, tickets, failedPosts] = await Promise.all([
    prisma.featureFlag.findMany(), prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.supportTicket.findMany({ orderBy: [{ updatedAt: "desc" }], where: { status: { not: "closed" } }, take: 50, include: { user: { select: { email: true, plan: true } }, messages: { orderBy: { createdAt: "asc" } } } }),
    prisma.scheduledPost.findMany({ where: { status: "failed" }, orderBy: { updatedAt: "desc" }, take: 30, select: { id: true, platform: true, lastError: true, attempts: true, updatedAt: true, workspaceId: true } }),
  ]);
  return { flags: Object.entries(FLAGS).map(([key, f]) => ({ key, ...f, enabled: flags.find((x) => x.key === key)?.enabled ?? f.default })), announcements, tickets, failedPosts };
});
export const POST = route({ staff: "SUPPORT", body: z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("flag"), key: z.string(), enabled: z.boolean() }),
  z.strictObject({ action: z.literal("announce"), title: z.string().trim().min(1).max(150), body: z.string().trim().min(1).max(2000), days: z.number().int().min(1).max(90) }),
  z.strictObject({ action: z.literal("end_announcement"), id: z.string() }),
  z.strictObject({ action: z.literal("reply"), ticketId: z.string(), message: z.string().trim().min(1).max(5000), close: z.boolean().default(false) }),
  z.strictObject({ action: z.literal("retry_job"), id: z.string() }),
]) }, async ({ ctx, body }) => {
  if (body.action !== "reply" && ctx.user.platformRole !== "SUPER_ADMIN") throw forbidden();
  switch (body.action) {
    case "flag":
      if (!Object.hasOwn(FLAGS, body.key)) throw notFound("Flag");
      await prisma.featureFlag.upsert({ where: { key: body.key }, create: { key: body.key, enabled: body.enabled }, update: { enabled: body.enabled } }); break;
    case "announce": await prisma.announcement.create({ data: { title: body.title, body: body.body, expiresAt: new Date(Date.now() + body.days * 86_400_000) } }); break;
    case "end_announcement": await prisma.announcement.update({ where: { id: body.id }, data: { active: false } }); break;
    case "reply": {
      const t = await prisma.supportTicket.update({ where: { id: body.ticketId }, data: { status: body.close ? "closed" : "answered", messages: { create: { body: body.message, fromStaff: true } } } });
      await notifyUser(t.userId, { category: "system", title: `Support replied: ${t.subject}`, body: body.message.slice(0, 300), href: "/dashboard/support" }); break;
    }
    case "retry_job": {
      const job = await prisma.job.findUnique({ where: { id: body.id } });
      // Its people decide after looking at the network: publishing again from here could post twice.
      if (job?.type === "publish_post") throw new ApiError(409, "Only the workspace can retry a post, from its calendar", "invalid_state");
      const runId = job?.type === "run_workflow" && job.status === "dead" ? String((job.payload as { runId?: string }).runId) : null;
      if (runId) await prisma.workflowRun.updateMany({ where: { id: runId, status: "failed" }, data: { status: "queued", finishedAt: null } });
      const { count } = await prisma.job.updateMany({ where: { id: body.id, status: "dead" }, data: { status: "queued", attempts: 0, runAt: new Date(), finishedAt: null } });
      if (!count) throw new ApiError(409, "That job is not waiting for a retry", "invalid_state");
    }
  }
  await audit({ userId: ctx.user.id, category: "admin", action: `operations.${body.action}`, meta: body.action === "reply" ? { ticketId: body.ticketId } : body });
});
