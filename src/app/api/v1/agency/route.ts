import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { overview } from "@/lib/analytics";
import { DAY } from "@/lib/dates";

/** Every workspace this person administers. Built from their own memberships, never from a supplied id. */
export const GET = route({}, async ({ ctx }) => {
  const rows = await prisma.membership.findMany({ where: { userId: ctx.user.id, role: { in: ["OWNER", "ADMIN"] } }, include: { workspace: { include: { _count: { select: { memberships: true } } } } }, orderBy: { createdAt: "asc" }, take: 50 });
  const end = new Date(), start = new Date(end.getTime() - 30 * DAY);
  return { items: await Promise.all(rows.map(async ({ workspace: w, role }) => {
    const [o, pending, failed] = await Promise.all([overview(w.id, start, end), prisma.scheduledPost.count({ where: { workspaceId: w.id, status: "pending_approval" } }), prisma.scheduledPost.count({ where: { workspaceId: w.id, status: "failed" } })]);
    return { id: w.id, name: w.name, role, members: w._count.memberships, published: o.publishing.published, weeksOnTarget: o.publishing.weeksOnTarget, weeks: o.publishing.weeks.length, newContacts: o.crm.newContacts, revenueCents: o.revenue.cents, currency: w.currency, pending, failed };
  })) };
});
