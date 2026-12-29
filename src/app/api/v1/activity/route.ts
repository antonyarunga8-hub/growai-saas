import { pageArgs, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";

/** What was changed in this workspace's security, billing and data, and by whom. */
export const GET = route({ can: "manage" }, async ({ ctx, query }) => {
  const where = { workspaceId: ctx.workspace.id }, { take, skip } = pageArgs(query, 50);
  const [items, total] = await Promise.all([prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take, skip, select: { id: true, category: true, action: true, userId: true, createdAt: true } }), prisma.auditLog.count({ where })]);
  const people = await prisma.user.findMany({ where: { id: { in: items.flatMap((i) => i.userId ?? []) } }, select: { id: true, name: true } });
  return { items: items.map(({ userId, ...i }) => ({ ...i, by: userId ? people.find((p) => p.id === userId)?.name ?? "Deleted account" : "GrowAI" })), total };
});
