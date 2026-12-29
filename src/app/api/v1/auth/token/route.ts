import { z } from "zod";
import { clientIp, publicRoute } from "@/lib/http";
import { authenticate } from "@/lib/auth";
import { issueTokens, revokeFamily, rotate } from "@/lib/tokens";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { sha256 } from "@/lib/crypto";

const body = z.discriminatedUnion("grant", [
  z.strictObject({ grant: z.literal("password"), email: z.email(), password: z.string().max(200), device: z.string().max(100).optional(), code: z.string().trim().max(40).optional() }),
  z.strictObject({ grant: z.literal("refresh"), refreshToken: z.string().max(200) }),
]);
/** Mobile sign-in and token refresh. */
export const POST = publicRoute({ body, rate: [60, 3600] }, async ({ req, body }) => {
  if (body.grant === "refresh") return rotate(body.refreshToken);
  const user = await authenticate(body.email, body.password, "mobile", body.code, clientIp(req));
  if (!user) throw new ApiError(401, "That email and password do not match", "invalid_credentials");
  return { ...(await issueTokens(user.id, body.device)), user: { id: user.id, name: user.name, email: user.email } };
});
export const DELETE = publicRoute({ body: z.strictObject({ refreshToken: z.string().max(200) }), rate: [60, 3600] }, async ({ body }) => {
  const token = await prisma.apiToken.findUnique({ where: { tokenHash: sha256(body.refreshToken) } });
  if (token?.familyId) await revokeFamily(token.familyId);
});
