import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { sha256 } from "@/lib/crypto";
import { audit } from "@/lib/audit";

export const POST = route({ body: z.strictObject({ token: z.string().max(200) }), rate: [20, 3600] }, async ({ ctx, body }) => {
  const inv = await prisma.invitation.findUnique({ where: { tokenHash: sha256(body.token) } });
  if (!inv || inv.acceptedAt || inv.expiresAt < new Date()) throw new ApiError(400, "This invitation is no longer valid. Ask for a new one.", "invalid_token");
  if (inv.email !== ctx.user.email?.toLowerCase()) throw new ApiError(403, `This invitation was sent to ${inv.email}. Sign in with that address to accept it.`, "wrong_account");
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.invitation.updateMany({ where: { id: inv.id, acceptedAt: null }, data: { acceptedAt: new Date() } });
    if (count) await tx.membership.createMany({ data: [{ workspaceId: inv.workspaceId, userId: ctx.user.id, role: inv.role }], skipDuplicates: true });
  });
  await audit({ workspaceId: inv.workspaceId, userId: ctx.user.id, category: "security", action: "invitation.accepted" });
  return { workspaceId: inv.workspaceId };
});
