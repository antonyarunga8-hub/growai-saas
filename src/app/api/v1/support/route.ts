import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";

const text = z.string().trim().min(1).max(5000);
export const GET = route({}, async ({ ctx }) => ({ items: await prisma.supportTicket.findMany({ where: { userId: ctx.user.id }, orderBy: { updatedAt: "desc" }, take: 50, include: { messages: { orderBy: { createdAt: "asc" } } } }) }));
export const POST = route({ rate: [20, 3600], body: z.union([z.strictObject({ subject: z.string().trim().min(1).max(200), message: text }), z.strictObject({ ticketId: z.string(), message: text })]) }, async ({ ctx, body }) => {
  if ("subject" in body) return prisma.supportTicket.create({ data: { userId: ctx.user.id, subject: body.subject, priority: ctx.user.plan === "FREE" ? "normal" : "high", messages: { create: { body: body.message } } } });
  const { count } = await prisma.supportTicket.updateMany({ where: { id: body.ticketId, userId: ctx.user.id }, data: { status: "open" } });
  if (!count) throw notFound("Ticket");
  return prisma.ticketMessage.create({ data: { ticketId: body.ticketId, body: body.message } });
});
