import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, forbidden, notFound } from "@/lib/errors";
import { ASSIGNABLE_ROLES, can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import type { Ctx } from "@/lib/context";

async function find(ctx: Ctx, id: string) {
  const m = await prisma.membership.findFirst({ where: { ...(id === "me" ? { userId: ctx.user.id } : { id }), workspaceId: ctx.workspace.id } });
  if (!m) throw notFound("Member");
  if (m.role === "OWNER") throw new ApiError(400, "The owner cannot be changed or removed", "invalid");
  return m;
}
export const PATCH = route({ can: "manage", body: z.strictObject({ role: z.enum(ASSIGNABLE_ROLES) }) }, async ({ ctx, params, body }) => {
  const m = await find(ctx, params.id);
  if (m.role === "CLIENT" && body.role !== "CLIENT" && (await prisma.membership.count({ where: { workspaceId: ctx.workspace.id, role: { not: "CLIENT" } } })) >= ctx.limits.seats) throw new ApiError(402, "All seats on your plan are in use", "plan_limit");
  await prisma.membership.update({ where: { id: m.id }, data: { role: body.role } });
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "member.role_changed", targetId: m.userId, meta: { from: m.role, to: body.role } });
});
export const DELETE = route({}, async ({ ctx, params }) => {
  const m = await find(ctx, params.id);
  if (m.userId !== ctx.user.id && !can(ctx.role, "manage")) throw forbidden();
  await prisma.$transaction([
    prisma.membership.delete({ where: { id: m.id } }),
    prisma.apiToken.updateMany({ where: { userId: m.userId, workspaceId: ctx.workspace.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.task.updateMany({ where: { workspaceId: ctx.workspace.id, assigneeId: m.userId }, data: { assigneeId: null } }),
  ]);
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "member.removed", targetId: m.userId });
});
