import { z } from "zod";
import { publicRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { createOneTimeToken } from "@/lib/tokens";
import { appUrl, emailConfigured } from "@/lib/email";
import { enqueue } from "@/lib/jobs/queue";
import { notConfigured } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";

export const POST = publicRoute({ body: z.strictObject({ email: z.email().max(320).toLowerCase() }), rate: [10, 3600] }, async ({ body: { email } }) => {
  if (!emailConfigured() && process.env.NODE_ENV === "production") throw notConfigured("Password reset email");
  await rateLimit(`forgot:${email}`, 3, 3600);
  if (await prisma.user.findUnique({ where: { email } })) {
    const token = await createOneTimeToken("reset", email, 60 * 60_000);
    await enqueue("email", { to: email, subject: "Reset your password", body: "This link works once and expires in an hour. If you did not ask for it, you can ignore this email.", action: { label: "Choose a new password", url: appUrl(`/reset?token=${token}`) } });
  }
});
