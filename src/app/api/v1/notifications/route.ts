import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const GET = route({}, async ({ ctx, query }) => {
  const where = { userId: ctx.user.id, ...(query.get("unread") === "true" && { readAt: null }) };
  const [items, unread, announcements] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, take: 60 }), prisma.notification.count({ where: { userId: ctx.user.id, readAt: null } }),
    prisma.announcement.findMany({ where: { active: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, orderBy: { createdAt: "desc" }, take: 3 }),
  ]);
  return { items, unread, announcements };
});
export const POST = route({ body: z.strictObject({ ids: z.array(z.string()).max(100).optional() }) }, async ({ ctx, body }) => {
  await prisma.notification.updateMany({ where: { userId: ctx.user.id, readAt: null, ...(body.ids && { id: { in: body.ids } }) }, data: { readAt: new Date() } });
});
