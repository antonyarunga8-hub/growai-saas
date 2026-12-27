import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { createPlan } from "@/lib/ai/director";
import { notFound } from "@/lib/errors";
import { DAY } from "@/lib/dates";

export const maxDuration = 120;
export const GET = route({ can: "read" }, async ({ ctx }) => ({ items: await prisma.marketingPlan.findMany({ where: { workspaceId: ctx.workspace.id }, orderBy: { createdAt: "desc" }, take: 20 }) }));
export const POST = route({ can: "write", body: z.strictObject({ period: z.enum(["weekly", "monthly"]) }) }, ({ ctx, body }) => createPlan(ctx, body.period));
/** Turns a plan's actions into dated tasks. */
export const PUT = route({ can: "write", body: z.strictObject({ planId: z.string() }) }, async ({ ctx, body }) => {
  const row = await prisma.marketingPlan.findFirst({ where: { id: body.planId, workspaceId: ctx.workspace.id } });
  if (!row) throw notFound("Plan");
  const { actions } = row.plan as { actions: { title: string; reasoning: string; measureBy: string; dueInDays: number }[] };
  const { count } = await prisma.task.createMany({ data: actions.slice(0, 30).map((a) => ({ workspaceId: ctx.workspace.id, title: a.title.slice(0, 300), notes: `${a.reasoning}\n\nMeasure by: ${a.measureBy}`, dueAt: new Date(row.createdAt.getTime() + Math.min(60, Math.max(0, a.dueInDays)) * DAY) })) });
  return { created: count };
});
