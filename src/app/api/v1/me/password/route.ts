import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { ApiError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";

/** Google-only accounts set their first password through the emailed reset link, which proves they own the address. */
export const POST = route({ body: z.strictObject({ current: z.string().max(200), next: z.string().min(10, "Use at least 10 characters").max(200) }), rate: [5, 900] }, async ({ ctx, body }) => {
  if (!ctx.user.passwordHash) throw new ApiError(400, "Use the password reset email to set your first password", "invalid");
  if (!(await verifyPassword(body.current, ctx.user.passwordHash))) throw new ApiError(400, "Your current password is not correct", "invalid");
  await prisma.user.update({ where: { id: ctx.user.id }, data: { passwordHash: await hashPassword(body.next), sessionVersion: { increment: 1 } } });
  await prisma.apiToken.updateMany({ where: { userId: ctx.user.id, kind: { not: "api_key" }, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit({ userId: ctx.user.id, category: "security", action: "password.changed" });
  await notifyUser(ctx.user.id, { category: "security", title: "Your password was changed", body: "Every device was signed out. If this was not you, reset your password now." });
});
