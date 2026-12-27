import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notFound } from "@/lib/errors";
import type { Ctx } from "@/lib/context";
import { ADAPTERS } from "@/lib/social/adapters";
import { openAccount } from "@/lib/social/accounts";
import type { Platform } from "@/lib/platforms";
import { classify } from "@/lib/inbox";
import { createRecord, getResource } from "@/lib/resources/engine";

async function find(ctx: Ctx, id: string) {
  const c = await prisma.conversation.findFirst({ where: { id, workspaceId: ctx.workspace.id }, include: { messages: { orderBy: { sentAt: "asc" }, take: 200 }, contact: { select: { id: true, name: true } }, socialAccount: true } });
  if (!c) throw notFound("Conversation");
  return c;
}
export const GET = route({ can: "read" }, async ({ ctx, params }) => {
  const { socialAccount, ...c } = await find(ctx, params.id);
  return { ...c, canReply: Boolean(socialAccount?.accessTokenEnc && ADAPTERS[c.platform as Platform]?.reply) };
});
export const PATCH = route({ can: "write", body: z.strictObject({ status: z.enum(["open", "pending", "closed"]).optional(), assigneeId: z.string().nullable().optional(), followUpAt: z.iso.datetime({ offset: true }).nullable().optional() }) }, async ({ ctx, params, body }) => {
  const c = await find(ctx, params.id);
  if (body.assigneeId && !(await prisma.membership.findFirst({ where: { workspaceId: ctx.workspace.id, userId: body.assigneeId } }))) throw notFound("Team member");
  await prisma.conversation.update({ where: { id: c.id }, data: body });
});
const text = z.string().trim().min(1).max(2000);
export const POST = route({ can: "write", rate: [60, 600], body: z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("note"), text }), z.strictObject({ action: z.literal("reply"), text }), z.strictObject({ action: z.literal("assist") }), z.strictObject({ action: z.literal("create_contact") }),
]) }, async ({ ctx, params, body }) => {
  const c = await find(ctx, params.id);
  const author = ctx.user.name ?? ctx.user.email ?? "Team";
  switch (body.action) {
    case "note": return prisma.message.create({ data: { conversationId: c.id, direction: "note", author, body: body.text, createdById: ctx.user.id } });
    case "assist": return classify(ctx, c.id);
    case "create_contact": {
      if (c.contactId) throw new ApiError(409, "This conversation already has a contact", "conflict");
      const contact = await createRecord(getResource("contacts", ctx, "write"), ctx, { name: c.participant, handle: c.participant, platform: c.platform, source: "inbox", stage: "follower", loyalty: "engaged" });
      await prisma.conversation.update({ where: { id: c.id }, data: { contactId: contact.id } });
      return contact;
    }
    // One person, one conversation, one press of Send. There is no bulk path.
    case "reply": {
      const reply = ADAPTERS[c.platform as Platform]?.reply;
      if (!reply || !c.socialAccount) throw new ApiError(400, `Reply on ${c.platform} directly; its API access here is read-only`, "unsupported");
      let sent;
      try { sent = await reply(await openAccount(c.socialAccount), c.externalId, body.text); }
      catch (e) { throw new ApiError(502, `${c.platform} did not confirm the reply: ${(e as Error).message}`, "platform_error"); }
      const [message] = await prisma.$transaction([
        prisma.message.create({ data: { conversationId: c.id, direction: "out", author, body: body.text, externalId: sent.externalId, createdById: ctx.user.id } }),
        prisma.conversation.update({ where: { id: c.id }, data: { status: "pending", lastMessageAt: new Date() } }),
      ]);
      return message;
    }
  }
});
