import { z } from "zod";
import { pageArgs, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";

export const GET = route({ staff: "SUPPORT" }, async ({ query }) => {
  const { page, ...args } = pageArgs(query);
  const q = query.get("q")?.slice(0, 100);
  const where = q ? { OR: [{ email: { contains: q, mode: "insensitive" as const } }, { name: { contains: q, mode: "insensitive" as const } }] } : {};
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, ...args, select: { id: true, name: true, email: true, plan: true, subscriptionStatus: true, platformRole: true, suspendedAt: true, emailVerified: true, createdAt: true, _count: { select: { ownedWorkspaces: true, aiUsage: true } } } }),
    prisma.user.count({ where }),
  ]);
  return { items, total, page };
});
export const PATCH = route({ staff: "SUPER_ADMIN", body: z.strictObject({ id: z.string(), suspended: z.boolean().optional(), plan: z.enum(["FREE", "PRO", "AGENCY"]).optional(), platformRole: z.enum(["USER", "SUPPORT", "SUPER_ADMIN"]).optional(), reason: z.string().trim().min(3, "Give a reason for the audit log").max(500) }) }, async ({ ctx, body: { id, reason, suspended, ...rest } }) => {
  if (id === ctx.user.id) throw new ApiError(400, "You cannot change your own access", "invalid");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw notFound("User");
  if (rest.plan && user.stripeSubscriptionId) throw new ApiError(409, "This plan is managed by an active Stripe subscription", "invalid_state");
  await prisma.user.update({ where: { id }, data: { ...rest, ...(suspended !== undefined && { suspendedAt: suspended ? new Date() : null, sessionVersion: { increment: 1 } }) } });
  if (suspended) await prisma.apiToken.updateMany({ where: { userId: id, kind: { not: "api_key" }, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit({ userId: ctx.user.id, category: "admin", action: "user.updated", targetType: "user", targetId: id, meta: { ...rest, suspended, reason } });
  if (rest.plan) await notifyUser(id, { category: "billing", title: `Your plan is now ${rest.plan}`, href: "/dashboard/settings/billing" });
});
