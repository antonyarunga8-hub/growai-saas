import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notFound } from "@/lib/errors";
import { randomToken, sha256 } from "@/lib/crypto";
import { audit } from "@/lib/audit";

const mine = (workspaceId: string) => ({ workspaceId, kind: "api_key", revokedAt: null });
export const GET = route({ can: "manage" }, async ({ ctx }) => ({ enabled: ctx.limits.apiKeys, items: await prisma.apiToken.findMany({ where: mine(ctx.workspace.id), select: { id: true, name: true, prefix: true, createdAt: true, lastUsedAt: true } }) }));
export const POST = route({ can: "manage", body: z.strictObject({ name: z.string().trim().min(1).max(60) }) }, async ({ ctx, body }) => {
  if (!ctx.limits.apiKeys) throw new ApiError(402, "API keys are part of the Agency plan", "plan_limit");
  const key = `gak_${randomToken()}`;
  await prisma.apiToken.create({ data: { userId: ctx.user.id, workspaceId: ctx.workspace.id, kind: "api_key", name: body.name, prefix: key.slice(0, 10), tokenHash: sha256(key) } });
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "api_key.created", meta: { name: body.name } });
  return { key };
});
export const DELETE = route({ can: "manage", body: z.strictObject({ id: z.string() }) }, async ({ ctx, body }) => {
  const { count } = await prisma.apiToken.updateMany({ where: { ...mine(ctx.workspace.id), id: body.id }, data: { revokedAt: new Date() } });
  if (!count) throw notFound("API key");
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "api_key.revoked", targetId: body.id });
});
