import { pageArgs, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const GET = route({ can: "read" }, async ({ ctx, query }) => {
  const { page, ...args } = pageArgs(query);
  const pick = (k: string) => (query.get(k) ? { [k]: query.get(k)! } : {});
  const where = { workspaceId: ctx.workspace.id, ...pick("status"), ...pick("platform"), ...pick("sentiment"), ...(query.get("mine") === "true" && { assigneeId: ctx.user.id }) };
  const [items, total] = await Promise.all([
    prisma.conversation.findMany({ where, orderBy: { lastMessageAt: "desc" }, ...args, include: { messages: { orderBy: { sentAt: "desc" }, take: 1 }, contact: { select: { id: true, name: true } } } }),
    prisma.conversation.count({ where }),
  ]);
  return { items, total, page };
});
