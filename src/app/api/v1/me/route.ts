import { z } from "zod";
import { route } from "@/lib/http";
import { prisma, json } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { ApiError } from "@/lib/errors";
import { deleteAccount } from "@/lib/account";
import { DEFAULT_EMAIL, NOTIFICATION_CATEGORIES } from "@/lib/notify";
import { isTimeZone } from "@/lib/dates";
import { aiConfigured } from "@/lib/ai/provider";
import { emailConfigured } from "@/lib/email";
import { billingConfigured } from "@/lib/stripe";

const preference = z.strictObject({ inApp: z.boolean().optional(), email: z.boolean().optional() });

export const GET = route({}, async ({ ctx }) => {
  const [memberships, unread] = await Promise.all([
    prisma.membership.findMany({ where: { userId: ctx.user.id }, include: { workspace: { select: { id: true, name: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.notification.count({ where: { userId: ctx.user.id, readAt: null } }),
  ]);
  const { id, name, email, image, emailVerified, platformRole, timezone, onboardedAt, notificationPreferences } = ctx.user;
  return {
    user: { id, name, email, image, emailVerified, platformRole, timezone, onboardedAt, notificationPreferences, hasPassword: Boolean(ctx.user.passwordHash) },
    notificationCategories: NOTIFICATION_CATEGORIES.map((key) => ({ key, emailDefault: DEFAULT_EMAIL[key] })),
    workspace: ctx.workspace, role: ctx.role, plan: ctx.plan, limits: ctx.limits, unread,
    permissions: Object.fromEntries((["review", "read", "write", "approve", "manage", "owner"] as const).map((a) => [a, can(ctx.role, a)])),
    workspaces: memberships.map((m) => ({ ...m.workspace, role: m.role })),
    services: { ai: aiConfigured(), email: emailConfigured(), billing: billingConfigured() },
  };
});
export const PATCH = route({ body: z.strictObject({
  name: z.string().trim().min(1).max(100).optional(), timezone: z.string().refine(isTimeZone, "Unknown time zone").optional(), onboarded: z.literal(true).optional(),
  notificationPreferences: z.partialRecord(z.enum(NOTIFICATION_CATEGORIES), preference).optional(),
}) }, async ({ ctx, body: { onboarded, notificationPreferences, ...rest } }) => {
  await prisma.user.update({ where: { id: ctx.user.id }, data: { ...rest, ...(onboarded && { onboardedAt: new Date() }), ...(notificationPreferences && { notificationPreferences: json(notificationPreferences) }) } });
});
export const DELETE = route({ body: z.strictObject({ confirmEmail: z.string() }), rate: [5, 3600] }, async ({ ctx, body }) => {
  if (body.confirmEmail.trim().toLowerCase() !== ctx.user.email?.toLowerCase()) throw new ApiError(400, "Type your account email exactly to confirm", "invalid");
  await deleteAccount(ctx.user.id);
});
