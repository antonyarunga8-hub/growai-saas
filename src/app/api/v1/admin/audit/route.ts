import { pageArgs, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const GET = route({ staff: "SUPER_ADMIN" }, async ({ query }) => {
  const { page, ...args } = pageArgs(query);
  const where = query.get("category") ? { category: query.get("category")! } : {};
  const [items, total] = await Promise.all([prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, ...args }), prisma.auditLog.count({ where })]);
  const users = await prisma.user.findMany({ where: { id: { in: items.flatMap((i) => i.userId ?? []) } }, select: { id: true, email: true } });
  const emails = new Map(users.map((u) => [u.id, u.email]));
  return { items: items.map((i) => ({ ...i, actor: i.userId ? emails.get(i.userId) ?? "deleted user" : "system" })), total, page };
});
