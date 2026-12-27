import { z } from "zod";
import { route } from "@/lib/http";
import { deleteRecord, getRecord, getResource, updateRecord } from "@/lib/resources/engine";
import { prisma } from "@/lib/prisma";

export const GET = route({ can: "review" }, async ({ ctx, params }) => {
  const def = getResource(params.resource, ctx, "read");
  const record = await getRecord(def, ctx, params.id);
  const link = ({ contacts: "contactId", companies: "companyId", deals: "dealId", campaigns: "campaignId" } as Record<string, string>)[def.key];
  if (!link) return { record };
  const where = { workspaceId: ctx.workspace.id, [link]: params.id };
  const [activities, tasks] = await Promise.all([
    prisma.activity.findMany({ where, orderBy: { occurredAt: "desc" }, take: 50 }),
    prisma.task.findMany({ where, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return { record, activities, tasks };
});
export const PATCH = route({ can: "write", body: z.record(z.string(), z.unknown()) }, ({ ctx, params, body }) => updateRecord(getResource(params.resource, ctx, "write"), ctx, params.id, body));
export const DELETE = route({ can: "write" }, ({ ctx, params }) => deleteRecord(getResource(params.resource, ctx, "write"), ctx, params.id));
