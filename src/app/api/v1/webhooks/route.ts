import { randomUUID } from "node:crypto";
import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { encrypt, randomToken, sha256 } from "@/lib/crypto";
import { webhookUrlProblem } from "@/lib/webhooks";
import { audit } from "@/lib/audit";

const name = z.string().trim().min(1).max(100);
export const GET = route({ can: "manage" }, async ({ ctx }) => ({ items: await prisma.webhookEndpoint.findMany({ where: { workspaceId: ctx.workspace.id }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, direction: true, url: true, enabled: true, lastUsedAt: true, createdAt: true, deliveries: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, ok: true, status: true, error: true, createdAt: true } } } }) }));
/** The secret, or the private address for incoming calls, is shown once. */
export const POST = route({ can: "manage", body: z.discriminatedUnion("direction", [
  z.strictObject({ direction: z.literal("out"), name, url: z.string().trim().max(2000).superRefine((v, c) => { const p = webhookUrlProblem(v); if (p) c.addIssue({ code: "custom", message: p }); }) }),
  z.strictObject({ direction: z.literal("in"), name }),
]) }, async ({ ctx, body }) => {
  if (await prisma.webhookEndpoint.count({ where: { workspaceId: ctx.workspace.id } }) >= 20) throw new ApiError(400, "A workspace can have 20 webhooks", "limit");
  const id = randomUUID(), token = randomToken(), secret = `whs_${token}`;
  await prisma.webhookEndpoint.create({ data: { id, workspaceId: ctx.workspace.id, name: body.name, direction: body.direction, ...(body.direction === "out" ? { url: body.url, secretEnc: encrypt(secret, `webhook:${id}`) } : { tokenHash: sha256(token) }) } });
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "webhook.created", targetId: id, meta: { direction: body.direction } });
  return { id, ...(body.direction === "out" ? { secret } : { address: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/hooks/${token}` }) };
});
