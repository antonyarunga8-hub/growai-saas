import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";
import { findQuarter, layOutBriefs, quarterDetail, saveReview } from "@/lib/quarter";

const week = z.number().int().min(0).max(12);
export const GET = route({ can: "read" }, ({ ctx, params }) => quarterDetail(ctx.workspace.id, params.id));
export const POST = route({ can: "write", rate: [60, 600], body: z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("lay_out"), fromWeek: week.optional(), toWeek: week.optional() }),
  z.strictObject({ action: z.literal("review"), kind: z.enum(["weekly", "monthly"]), index: week }),
  z.strictObject({ action: z.literal("note"), reviewId: z.string().max(60), learned: z.string().trim().max(5000), change: z.string().trim().max(5000) }),
]) }, async ({ ctx, params, body }) => {
  if (body.action === "lay_out") return layOutBriefs(ctx, params.id, body.fromWeek, body.toWeek);
  const q = await findQuarter(ctx.workspace.id, params.id);
  if (body.action === "review") return saveReview(q, body.kind, body.index);
  const { count } = await prisma.quarterReview.updateMany({ where: { id: body.reviewId, quarterId: q.id }, data: { learned: body.learned || null, change: body.change || null } });
  if (!count) throw notFound("Review");
});
