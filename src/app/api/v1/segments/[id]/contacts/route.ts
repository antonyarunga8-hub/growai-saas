import { pageArgs, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";
import { segmentWhere } from "@/lib/resources/engine";

export const GET = route({ can: "read" }, async ({ ctx, params, query }) => {
  const segment = await prisma.segment.findFirst({ where: { id: params.id, workspaceId: ctx.workspace.id } });
  if (!segment) throw notFound("Segment");
  const { page, ...args } = pageArgs(query);
  const where = segmentWhere(segment);
  const [items, total] = await Promise.all([prisma.contact.findMany({ where, orderBy: { name: "asc" }, ...args }), prisma.contact.count({ where })]);
  return { segment, items, total, page };
});
