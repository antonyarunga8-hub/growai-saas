import { randomUUID } from "node:crypto";
import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notFound } from "@/lib/errors";
import { deliver } from "@/lib/webhooks";
import { audit } from "@/lib/audit";

export const PATCH = route({ can: "manage", body: z.strictObject({ enabled: z.boolean() }) }, async ({ ctx, params, body }) => {
  if (!(await prisma.webhookEndpoint.updateMany({ where: { id: params.id, workspaceId: ctx.workspace.id }, data: body })).count) throw notFound("Webhook");
});
export const POST = route({ can: "manage", rate: [10, 60], body: z.strictObject({ action: z.literal("test") }) }, async ({ ctx, params }) => {
  try { return { result: await deliver(ctx.workspace.id, params.id, { id: randomUUID(), event: "test", data: { message: "A test from GrowAI" } }) }; }
  catch (e) { throw new ApiError(400, (e as Error).message, "delivery_failed"); }
});
export const DELETE = route({ can: "manage" }, async ({ ctx, params }) => {
  if (!(await prisma.webhookEndpoint.deleteMany({ where: { id: params.id, workspaceId: ctx.workspace.id } })).count) throw notFound("Webhook");
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "webhook.deleted", targetId: params.id });
});
