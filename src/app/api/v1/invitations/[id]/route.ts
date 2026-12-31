import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";

export const DELETE = route({ can: "manage" }, async ({ ctx, params }) => {
  const { count } = await prisma.invitation.deleteMany({ where: { id: params.id, workspaceId: ctx.workspace.id, acceptedAt: null } });
  if (!count) throw notFound("Invitation");
});
