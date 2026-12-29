import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { quarterEnd, weekOf } from "@/lib/quarter";

/** Plans with their size. Creating and editing go through /r/quarters like any other record. */
export const GET = route({ can: "read" }, async ({ ctx }) => {
  const items = await prisma.marketingQuarter.findMany({ where: { workspaceId: ctx.workspace.id }, orderBy: [{ startsAt: "desc" }], include: { _count: { select: { briefs: true, pillars: true, channels: true } } } });
  return { items: items.map((q) => ({ ...q, endsAt: new Date(quarterEnd(q).getTime() - 86_400_000), currentWeek: weekOf(q, new Date(), ctx.workspace.timezone) })) };
});
