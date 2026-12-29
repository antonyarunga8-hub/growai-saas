import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/ai/team";
import { audit } from "@/lib/audit";

export const PUT = route({ can: "manage", body: z.strictObject({ role: z.enum(ROLES.map((r) => r.key) as [string, ...string[]]), enabled: z.boolean().optional(), autonomy: z.enum(["ask", "drafts"]).optional(), instructions: z.string().trim().max(3000).optional() }) }, async ({ ctx, body: { role, ...data } }) => {
  const saved = await prisma.agentSetting.upsert({ where: { workspaceId_role: { workspaceId: ctx.workspace.id, role } }, create: { workspaceId: ctx.workspace.id, role, ...data }, update: data });
  await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "agent.settings", targetId: role, meta: { enabled: saved.enabled, autonomy: saved.autonomy } });
  return saved;
});
