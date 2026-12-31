import { route } from "@/lib/http";
import { prisma, json } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { withinLimit } from "@/lib/plans";
import { ACTION_LABELS, OPERATORS, RECIPES, TRIGGERS, workflowSchema } from "@/lib/automation/definitions";

export const GET = route({ can: "read" }, async ({ ctx }) => {
  const workspaceId = ctx.workspace.id;
  const [items, runs, webhooks] = await Promise.all([
    prisma.workflow.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, include: { _count: { select: { runs: true } } } }),
    prisma.workflowRun.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 50, include: { workflow: { select: { name: true } } } }),
    prisma.webhookEndpoint.findMany({ where: { workspaceId, direction: "out" }, select: { id: true, name: true } }),
  ]);
  return { items, runs, webhooks, triggers: TRIGGERS, actions: ACTION_LABELS, operators: OPERATORS, recipes: RECIPES };
});
export const POST = route({ can: "manage", body: workflowSchema }, async ({ ctx, body }) => {
  if (!withinLimit(ctx.limits.workflows, await prisma.workflow.count({ where: { workspaceId: ctx.workspace.id } }))) throw new ApiError(402, `Your plan includes ${ctx.limits.workflows} automations. Upgrade for more.`, "plan_limit");
  return prisma.workflow.create({ data: { ...body, conditions: json(body.conditions), actions: json(body.actions), workspaceId: ctx.workspace.id, createdById: ctx.user.id } });
});
