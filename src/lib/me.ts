import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { DEFAULT_EMAIL, NOTIFICATION_CATEGORIES } from "@/lib/notify";
import { aiConfigured } from "@/lib/ai/provider";
import { emailConfigured } from "@/lib/email";
import { billingConfigured } from "@/lib/stripe";
import type { Ctx } from "@/lib/context";

/** Identity, workspace, permissions and configured services: everything a client needs to draw its shell. */
export async function mePayload(ctx: Ctx) {
  const [memberships, unread] = await Promise.all([
    prisma.membership.findMany({ where: { userId: ctx.user.id }, include: { workspace: { select: { id: true, name: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.notification.count({ where: { userId: ctx.user.id, readAt: null } }),
  ]);
  const { id, name, email, image, emailVerified, platformRole, timezone, onboardedAt, notificationPreferences } = ctx.user;
  return {
    user: { id, name, email, image, emailVerified, platformRole, timezone, onboardedAt, notificationPreferences, hasPassword: Boolean(ctx.user.passwordHash), mfa: Boolean(ctx.user.mfaEnabledAt) },
    notificationCategories: NOTIFICATION_CATEGORIES.map((key) => ({ key, emailDefault: DEFAULT_EMAIL[key] })),
    workspace: ctx.workspace, role: ctx.role, plan: ctx.plan, limits: ctx.limits, unread,
    permissions: Object.fromEntries((["review", "read", "write", "approve", "manage", "owner"] as const).map((a) => [a, can(ctx.role, a)])),
    workspaces: memberships.map((m) => ({ ...m.workspace, role: m.role })),
    services: { ai: aiConfigured(), email: emailConfigured(), billing: billingConfigured() },
  };
}
