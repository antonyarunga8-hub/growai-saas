import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { ASSIGNABLE_ROLES } from "@/lib/permissions";
import { randomToken, sha256 } from "@/lib/crypto";
import { appUrl, emailConfigured } from "@/lib/email";
import { enqueue } from "@/lib/jobs/queue";
import { audit } from "@/lib/audit";
import { DAY } from "@/lib/dates";

export const GET = route({ can: "read" }, async ({ ctx }) => {
  const workspaceId = ctx.workspace.id;
  const [members, invitations] = await Promise.all([
    prisma.membership.findMany({ where: { workspaceId }, include: { user: { select: { id: true, name: true, email: true, image: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.invitation.findMany({ where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, email: true, role: true, expiresAt: true } }),
  ]);
  return { members: members.map((m) => ({ id: m.id, role: m.role, ...{ userId: m.user.id, name: m.user.name ?? m.user.email, email: m.user.email, image: m.user.image } })), invitations, seats: ctx.limits.seats };
});
export const POST = route({ can: "manage", rate: [30, 3600], body: z.strictObject({ email: z.email().max(320).toLowerCase(), role: z.enum(ASSIGNABLE_ROLES) }) }, async ({ ctx, body }) => {
  const workspaceId = ctx.workspace.id;
  // Clients approve work; they do not use a team seat.
  if (body.role !== "CLIENT") {
    const [members, invites] = await Promise.all([
      prisma.membership.count({ where: { workspaceId, role: { not: "CLIENT" } } }),
      prisma.invitation.count({ where: { workspaceId, role: { not: "CLIENT" }, acceptedAt: null, expiresAt: { gt: new Date() }, email: { not: body.email } } }),
    ]);
    if (members + invites >= ctx.limits.seats) throw new ApiError(402, `Your plan includes ${ctx.limits.seats} ${ctx.limits.seats === 1 ? "seat" : "seats"} per workspace. Upgrade to invite more people.`, "plan_limit");
  } else if (ctx.plan !== "AGENCY") throw new ApiError(402, "Client approval access is part of the Agency plan", "plan_limit");
  if (await prisma.membership.findFirst({ where: { workspaceId, user: { email: body.email } } })) throw new ApiError(409, "That person is already a member", "conflict");
  const token = randomToken();
  const data = { role: body.role, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 7 * DAY), acceptedAt: null };
  await prisma.invitation.upsert({ where: { workspaceId_email: { workspaceId, email: body.email } }, create: { workspaceId, email: body.email, ...data }, update: data });
  const link = appUrl(`/invite?token=${token}`);
  await enqueue("email", { to: body.email, subject: `Join ${ctx.workspace.name} on GrowAI`, body: `${ctx.user.name ?? ctx.user.email} invited you to collaborate. The link expires in 7 days.`, action: { label: "Accept invitation", url: link } });
  await audit({ workspaceId, userId: ctx.user.id, category: "security", action: "member.invited", meta: { email: body.email, role: body.role } });
  return { link, emailed: emailConfigured() };
});
