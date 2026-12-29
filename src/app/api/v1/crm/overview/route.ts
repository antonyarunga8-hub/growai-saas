import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { DAY, isoDay, startOfWeek, utcDay } from "@/lib/dates";
import { CONTACT_STAGES, STAGES } from "@/lib/resources/definitions";

/** Everything here is counted from the workspace's own records at the moment of asking. */
export const GET = route({ can: "read" }, async ({ ctx }) => {
  const workspaceId = ctx.workspace.id, now = new Date(), since = new Date(now.getTime() - 90 * DAY), week = startOfWeek(now), paid = { status: { in: ["paid", "fulfilled"] } };
  const [stages, kinds, subscribed, deals, closed, overdue, dueSoon, support, created, quiet, top] = await Promise.all([
    prisma.contact.groupBy({ by: ["stage"], where: { workspaceId }, _count: true }), prisma.contact.groupBy({ by: ["kind"], where: { workspaceId }, _count: true }),
    prisma.contact.count({ where: { workspaceId, subscription: "subscribed" } }),
    prisma.deal.groupBy({ by: ["pipeline", "stage"], where: { workspaceId }, _count: true, _sum: { valueCents: true } }),
    prisma.deal.groupBy({ by: ["stage"], where: { workspaceId, closedAt: { gte: since } }, _count: true, _sum: { valueCents: true } }),
    prisma.task.count({ where: { workspaceId, status: "open", dueAt: { lt: utcDay(now) } } }), prisma.task.count({ where: { workspaceId, status: "open", dueAt: { gte: utcDay(now), lt: new Date(now.getTime() + 7 * DAY) } } }),
    prisma.supportRequest.count({ where: { workspaceId, status: { not: "resolved" } } }),
    prisma.contact.findMany({ where: { workspaceId, createdAt: { gte: new Date(week.getTime() - 11 * 7 * DAY) } }, select: { createdAt: true } }),
    prisma.contact.count({ where: { workspaceId, stage: { in: ["lead", "prospect"] }, OR: [{ lastContactedAt: null }, { lastContactedAt: { lt: new Date(now.getTime() - 14 * DAY) } }] } }),
    prisma.order.groupBy({ by: ["contactId"], where: { workspaceId, ...paid, contactId: { not: null } }, _sum: { amountCents: true }, _count: true, orderBy: { _sum: { amountCents: "desc" } }, take: 5 }),
  ]);
  const people = await prisma.contact.findMany({ where: { id: { in: top.flatMap((t) => t.contactId ?? []) }, workspaceId }, select: { id: true, name: true } });
  const won = closed.find((c) => c.stage === "won"), lost = closed.find((c) => c.stage === "lost"), decided = (won?._count ?? 0) + (lost?._count ?? 0);
  return {
    currency: ctx.workspace.currency, contacts: { total: stages.reduce((s, x) => s + x._count, 0), subscribed, needFollowUp: quiet, byStage: CONTACT_STAGES.map((stage) => ({ stage, count: stages.find((s) => s.stage === stage)?._count ?? 0 })), byKind: kinds.map((k) => ({ kind: k.kind, count: k._count })) },
    pipelines: ["SALES", "PARTNERSHIP", "INFLUENCER"].map((pipeline) => ({ pipeline, stages: STAGES.map((stage) => { const d = deals.find((x) => x.pipeline === pipeline && x.stage === stage); return { stage, count: d?._count ?? 0, valueCents: d?._sum.valueCents ?? 0 }; }) })),
    last90Days: { won: won?._count ?? 0, wonCents: won?._sum.valueCents ?? 0, lost: lost?._count ?? 0, winRate: decided ? Math.round(((won?._count ?? 0) / decided) * 100) : null },
    tasks: { overdue, dueSoon }, openSupport: support,
    newContacts: Array.from({ length: 12 }, (_, i) => { const from = new Date(week.getTime() - (11 - i) * 7 * DAY); return { week: isoDay(from), count: created.filter((c) => c.createdAt >= from && c.createdAt.getTime() < from.getTime() + 7 * DAY).length }; }),
    topCustomers: top.map((t) => ({ id: t.contactId, name: people.find((p) => p.id === t.contactId)?.name ?? "Unknown", orders: t._count, cents: t._sum.amountCents ?? 0 })),
  };
});
