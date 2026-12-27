import { createHash } from "node:crypto";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notConfigured, notFound } from "@/lib/errors";
import { PLATFORMS, type Platform } from "@/lib/platforms";
import { ADAPTERS, platformCredentials } from "@/lib/social/adapters";
import { hmac, randomToken, sign } from "@/lib/crypto";
import { withinLimit } from "@/lib/plans";
import { appUrl } from "@/lib/email";

/** Starts OAuth. POST, so another site cannot send a signed-in user into a connection flow. */
export const POST = route({ can: "manage" }, async ({ ctx, params }) => {
  const platform = PLATFORMS.find((p) => p.toLowerCase() === params.platform.toLowerCase()) as Platform | undefined;
  if (!platform) throw notFound("Platform");
  if (!platformCredentials(platform)) throw notConfigured(`The ${platform} connection`);
  if (!withinLimit(ctx.limits.socialAccounts, await prisma.socialAccount.count({ where: { workspaceId: ctx.workspace.id, status: { not: "revoked" } } }))) throw new ApiError(402, `Your plan includes ${ctx.limits.socialAccounts} connected accounts. Upgrade to add more.`, "plan_limit");
  const nonce = randomToken(16);
  const state = sign({ uid: ctx.user.id, ws: ctx.workspace.id, platform, nonce }, 600);
  const challenge = createHash("sha256").update(hmac(`pkce:${nonce}`)).digest("base64url");
  return { url: ADAPTERS[platform].authorizeUrl({ state, redirectUri: appUrl(`/api/v1/social/callback/${platform.toLowerCase()}`), challenge }) };
});
