import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notFound } from "@/lib/errors";
import { ACTIONS, findRole, type AgentAction } from "@/lib/ai/team";
import { assign, review } from "@/lib/ai/team-work";
import type { Ctx } from "@/lib/context";

async function detail(ctx: Ctx, id: string) {
  const t = await prisma.agentTask.findFirst({ where: { id, workspaceId: ctx.workspace.id }, include: { children: { select: { id: true, role: true, title: true, status: true } }, parent: { select: { id: true, role: true, title: true } } } });
  if (!t) throw notFound("Assignment");
  const people = await prisma.user.findMany({ where: { id: { in: [t.requestedById, t.reviewedById].flatMap((x) => x ?? []) } }, select: { id: true, name: true } });
  const by = (x: string | null) => people.find((p) => p.id === x)?.name ?? null;
  return { ...t, roleName: findRole(t.role)?.name ?? t.role, requestedBy: by(t.requestedById), reviewedBy: by(t.reviewedById),
    actions: (t.actions as unknown as AgentAction[]).map((a) => ({ ...a, label: ACTIONS[a.type]?.label ?? a.type, consequential: ACTIONS[a.type]?.consequential ?? true })) };
}
export const GET = route({ can: "read" }, ({ ctx, params }) => detail(ctx, params.id));
export const POST = route({ can: "write", body: z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("review"), approve: z.array(z.string().max(10)).max(200), note: z.string().trim().max(2000).optional() }),
  z.strictObject({ action: z.literal("retry") }),
]) }, async ({ ctx, params, body }) => {
  if (body.action === "review") { await review(ctx, params.id, body.approve, body.note); return detail(ctx, params.id); }
  const t = await prisma.agentTask.findFirst({ where: { id: params.id, workspaceId: ctx.workspace.id } });
  if (!t) throw notFound("Assignment");
  if (t.status !== "failed") throw new ApiError(409, "Only failed assignments can be tried again", "invalid_state");
  return assign(ctx, { role: t.role, capability: t.capability, ...(t.input as object) }, t.parentId ?? undefined);
});
