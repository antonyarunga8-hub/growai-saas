import { z } from "zod";
import { route } from "@/lib/http";
import { prisma, json } from "@/lib/prisma";
import { notFound } from "@/lib/errors";
import { workflowSchema } from "@/lib/automation/definitions";

export const PATCH = route({ can: "manage", body: z.union([z.strictObject({ enabled: z.boolean() }), workflowSchema]) }, async ({ ctx, params, body }) => {
  const data = "actions" in body ? { ...body, conditions: json(body.conditions), actions: json(body.actions) } : body;
  const { count } = await prisma.workflow.updateMany({ where: { id: params.id, workspaceId: ctx.workspace.id }, data });
  if (!count) throw notFound("Automation");
});
export const DELETE = route({ can: "manage" }, async ({ ctx, params }) => {
  const { count } = await prisma.workflow.deleteMany({ where: { id: params.id, workspaceId: ctx.workspace.id } });
  if (!count) throw notFound("Automation");
});
