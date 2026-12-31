import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notFound } from "@/lib/errors";
import { enqueue } from "@/lib/jobs/queue";
import { audit } from "@/lib/audit";
import { ADAPTERS } from "@/lib/social/adapters";
import type { Platform } from "@/lib/platforms";
import type { Ctx } from "@/lib/context";

const find = async (ctx: Ctx, id: string) => (await prisma.socialAccount.findFirst({ where: { id, workspaceId: ctx.workspace.id } })) ?? (() => { throw notFound("Account"); })();

/** Sync now. */
export const POST = route({ can: "write", rate: [10, 600] }, async ({ ctx, params }) => {
  const account = await find(ctx, params.id);
  if (!account.accessTokenEnc) throw new ApiError(409, "Reconnect this account first", "invalid_state");
  await enqueue("sync_account", { accountId: account.id }, { maxAttempts: 2 });
  if (ADAPTERS[account.platform as Platform].comments) await enqueue("sync_inbox", { accountId: account.id }, { maxAttempts: 2 });
});
/** Destroys the stored credentials. History stays, and upcoming automatic posts become reminders. */
export const DELETE = route({ can: "manage" }, async ({ ctx, params }) => {
  const account = await find(ctx, params.id);
  await prisma.$transaction([
    prisma.socialAccount.update({ where: { id: account.id }, data: { accessTokenEnc: null, refreshTokenEnc: null, status: "revoked", lastError: null } }),
    prisma.scheduledPost.updateMany({ where: { socialAccountId: account.id, status: { in: ["draft", "scheduled", "pending_approval"] } }, data: { mode: "reminder", socialAccountId: null } }),
  ]);
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "social.disconnected", targetId: account.id, meta: { platform: account.platform } });
});
