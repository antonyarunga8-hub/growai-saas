import { z } from "zod";
import { publicRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { consumeOneTimeToken } from "@/lib/tokens";

export const POST = publicRoute({ body: z.strictObject({ token: z.string().max(200) }), rate: [20, 3600] }, async ({ body }) => {
  const email = await consumeOneTimeToken("verify", body.token);
  await prisma.user.updateMany({ where: { email }, data: { emailVerified: new Date() } });
});
