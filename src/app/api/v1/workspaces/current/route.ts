import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { PLATFORMS } from "@/lib/platforms";
import { isTimeZone } from "@/lib/dates";
import { deleteWorkspaceFiles } from "@/lib/account";
import { audit } from "@/lib/audit";

const long = z.string().trim().max(3000).nullable().optional();
export const PATCH = route({ can: "manage", body: z.strictObject({
  name: z.string().trim().min(1).max(80).optional(), niche: z.string().trim().max(200).nullable().optional(), goals: long, audience: long, brandVoice: long,
  platforms: z.array(z.enum(PLATFORMS)).optional(), timezone: z.string().refine(isTimeZone, "Unknown time zone").optional(), currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  weeklyPosts: z.number().int().min(1).max(100).optional(), requireApproval: z.boolean().optional(),
}) }, ({ ctx, body }) => prisma.workspace.update({ where: { id: ctx.workspace.id }, data: body }));

export const DELETE = route({ can: "owner", body: z.strictObject({ confirmName: z.string() }) }, async ({ ctx, body }) => {
  if (body.confirmName !== ctx.workspace.name) throw new ApiError(400, "Type the workspace name exactly to confirm", "invalid");
  if ((await prisma.workspace.count({ where: { ownerId: ctx.user.id } })) < 2) throw new ApiError(400, "This is your only workspace. Delete your account instead.", "invalid");
  await deleteWorkspaceFiles(ctx.workspace.id);
  await prisma.workspace.delete({ where: { id: ctx.workspace.id } });
  await audit({ userId: ctx.user.id, category: "data", action: "workspace.deleted", targetId: ctx.workspace.id });
});
