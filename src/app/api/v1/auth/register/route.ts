import { z } from "zod";
import { publicRoute } from "@/lib/http";
import { prisma, isUniqueViolation } from "@/lib/prisma";
import { hashPassword } from "@/lib/crypto";
import { createWorkspace } from "@/lib/workspaces";
import { createOneTimeToken } from "@/lib/tokens";
import { appUrl, emailConfigured } from "@/lib/email";
import { enqueue } from "@/lib/jobs/queue";
import { requireFlag } from "@/lib/flags";
import { audit } from "@/lib/audit";
import { DAY, isTimeZone } from "@/lib/dates";

const body = z.strictObject({ name: z.string().trim().min(1).max(100), email: z.email().max(320).toLowerCase(), password: z.string().min(10, "Use at least 10 characters").max(200), timezone: z.string().refine(isTimeZone).catch("UTC").optional() });

export const POST = publicRoute({ body, rate: [10, 3600] }, async ({ body: { name, email, password, timezone } }) => {
  await requireFlag("registration");
  const passwordHash = await hashPassword(password);
  try {
    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { name, email, passwordHash, timezone } });
      const ws = await createWorkspace(u.id, `${name.split(" ")[0]}'s workspace`, tx);
      if (timezone) await tx.workspace.update({ where: { id: ws.id }, data: { timezone } });
      return u;
    });
    await audit({ userId: user.id, category: "auth", action: "account.created" });
    const token = await createOneTimeToken("verify", email, DAY);
    await enqueue("email", { to: email, subject: "Confirm your email", body: "Welcome to GrowAI. Confirm this address so we can reach you about your account.", action: { label: "Confirm email", url: appUrl(`/verify?token=${token}`) } });
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
    // Same answer either way, so this endpoint cannot be used to discover who has an account.
    await enqueue("email", { to: email, subject: "You already have a GrowAI account", body: "Someone tried to register with this address. If it was you, sign in or reset your password.", action: { label: "Sign in", url: appUrl("/login") } });
  }
  return { ok: true, emailConfigured: emailConfigured() };
});
