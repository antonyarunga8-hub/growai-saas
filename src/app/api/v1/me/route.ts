import { mePayload } from "@/lib/me";
import { z } from "zod";
import { route } from "@/lib/http";
import { prisma, json } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { deleteAccount } from "@/lib/account";
import { verifyPassword } from "@/lib/crypto";
import { NOTIFICATION_CATEGORIES } from "@/lib/notify";
import { isTimeZone } from "@/lib/dates";

const preference = z.strictObject({ inApp: z.boolean().optional(), email: z.boolean().optional(), push: z.boolean().optional() });

export const GET = route({}, ({ ctx }) => mePayload(ctx));
export const PATCH = route({ body: z.strictObject({
  name: z.string().trim().min(1).max(100).optional(), timezone: z.string().refine(isTimeZone, "Unknown time zone").optional(), onboarded: z.literal(true).optional(),
  notificationPreferences: z.partialRecord(z.enum(NOTIFICATION_CATEGORIES), preference).optional(),
}) }, async ({ ctx, body: { onboarded, notificationPreferences, ...rest } }) => {
  await prisma.user.update({ where: { id: ctx.user.id }, data: { ...rest, ...(onboarded && { onboardedAt: new Date() }), ...(notificationPreferences && { notificationPreferences: json(notificationPreferences) }) } });
});
export const DELETE = route({ body: z.strictObject({ confirmEmail: z.string(), password: z.string().max(200).optional() }), rate: [5, 3600] }, async ({ ctx, body }) => {
  if (body.confirmEmail.trim().toLowerCase() !== ctx.user.email?.toLowerCase()) throw new ApiError(400, "Type your account email exactly to confirm", "invalid");
  // A session left open on somebody else's device must not be enough to erase everything.
  if (ctx.user.passwordHash && !(await verifyPassword(body.password ?? "", ctx.user.passwordHash))) throw new ApiError(400, "Type your current password to confirm", "password_required");
  await deleteAccount(ctx.user.id);
});
