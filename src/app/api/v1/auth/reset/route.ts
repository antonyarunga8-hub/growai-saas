import { z } from "zod";
import { publicRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/crypto";
import { consumeOneTimeToken } from "@/lib/tokens";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";

export const POST = publicRoute({ body: z.strictObject({ token: z.string().max(200), password: z.string().min(10, "Use at least 10 characters").max(200) }), rate: [10, 3600] }, async ({ body }) => {
  const email = await consumeOneTimeToken("reset", body.token);
  // Every existing session ends: a reset is what people do after losing control of an account.
  const user = await prisma.user.update({ where: { email }, data: { passwordHash: await hashPassword(body.password), sessionVersion: { increment: 1 }, emailVerified: new Date() } });
  await prisma.apiToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit({ userId: user.id, category: "security", action: "password.reset" });
  await notifyUser(user.id, { category: "security", title: "Your password was changed", body: "If this was not you, reset it again now and contact support." });
});
