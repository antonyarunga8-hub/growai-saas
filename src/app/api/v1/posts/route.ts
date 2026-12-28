import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { createPost } from "@/lib/publishing";
import { postBody } from "@/lib/post-schema";
import { ApiError } from "@/lib/errors";

export const GET = route({ can: "review" }, async ({ ctx, query }) => {
  const day = z.coerce.date().optional();
  const from = day.parse(query.get("from") ?? undefined), to = day.parse(query.get("to") ?? undefined);
  if (from && to && to.getTime() - from.getTime() > 100 * 86_400_000) throw new ApiError(400, "Choose a range of up to 100 days", "invalid");
  const pick = (k: string) => (query.get(k) ? { [k]: query.get(k)! } : {});
  const where = { workspaceId: ctx.workspace.id, ...pick("platform"), ...pick("status"), ...pick("campaignId"), // Published posts belong to the day they went out, which may differ from the plan.
    ...((from || to) && { OR: [{ publishedAt: { gte: from, lt: to } }, { publishedAt: null, scheduledAt: { gte: from, lt: to } }] }), ...(ctx.role === "CLIENT" && { NOT: { status: "draft" } }) };
  return { items: await prisma.scheduledPost.findMany({ where, orderBy: { scheduledAt: query.get("order") === "desc" ? "desc" : "asc" }, take: 500, include: { campaign: { select: { id: true, name: true } }, socialAccount: { select: { id: true, handle: true, status: true } }, metric: true } }) };
});
export const POST = route({ can: "write", body: postBody }, ({ ctx, body }) => createPost(ctx, body));
