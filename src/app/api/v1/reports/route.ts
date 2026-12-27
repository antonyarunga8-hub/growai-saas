import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { REPORT_TYPES, saveReport } from "@/lib/reports";
import { ApiError } from "@/lib/errors";

/** Agency reports span workspaces, so only the person who made one can see it. */
const visible = (userId: string) => ({ OR: [{ type: { not: "agency" } }, { createdById: userId }] });
export const GET = route({ can: "review" }, async ({ ctx }) => ({ types: REPORT_TYPES, items: await prisma.report.findMany({ where: { workspaceId: ctx.workspace.id, ...visible(ctx.user.id) }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, type: true, title: true, createdAt: true, periodStart: true, periodEnd: true } }) }));
export const POST = route({ can: "write", rate: [30, 600], body: z.strictObject({ type: z.enum(REPORT_TYPES), campaignId: z.string().optional(), days: z.number().int().min(7).max(365).optional() }) }, ({ ctx, body }) => {
  if (body.type === "agency" && ctx.plan !== "AGENCY") throw new ApiError(402, "Agency reports are part of the Agency plan", "plan_limit");
  return saveReport(ctx.workspace.id, body.type, ctx.user.id, { campaignId: body.campaignId, days: body.days, viewerId: ctx.user.id });
});
