import { z } from "zod";
import { httpUrl, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { postPatch } from "@/lib/post-schema";
import { can } from "@/lib/permissions";
import { ApiError, forbidden, notFound } from "@/lib/errors";
import { markPublished, retryPost, reviewPost, scheduleNext, updatePost } from "@/lib/publishing";

export const GET = route({ can: "review" }, async ({ ctx, params }) => {
  const post = await prisma.scheduledPost.findFirst({ where: { id: params.id, workspaceId: ctx.workspace.id, ...(ctx.role === "CLIENT" && { NOT: { status: "draft" } }) }, include: { results: { orderBy: { createdAt: "desc" } }, metric: true, campaign: { select: { id: true, name: true } }, socialAccount: { select: { id: true, handle: true, status: true } } } });
  if (!post) throw notFound("Post");
  return post;
});
export const PATCH = route({ can: "write", body: postPatch }, ({ ctx, params, body }) => updatePost(ctx, params.id, body));
export const DELETE = route({ can: "write" }, async ({ ctx, params, query }) => {
  const workspaceId = ctx.workspace.id;
  const post = await prisma.scheduledPost.findFirst({ where: { id: params.id, workspaceId } });
  if (!post) throw notFound("Post");
  if (post.status === "publishing") throw new ApiError(409, "This post is being published right now", "invalid_state");
  // Skipping one post of a series must not end the series. The next one is created first because it reads the series start.
  if (query.get("series") !== "true" && ["scheduled", "pending_approval"].includes(post.status)) await scheduleNext(post);
  await prisma.scheduledPost.delete({ where: { id: post.id } });
  // Ending a series: with no recurrence on the remaining posts, nothing creates another.
  if (query.get("series") === "true" && post.seriesId) {
    await prisma.scheduledPost.deleteMany({ where: { workspaceId, seriesId: post.seriesId, status: { in: ["scheduled", "draft", "pending_approval"] } } });
    await prisma.scheduledPost.updateMany({ where: { workspaceId, seriesId: post.seriesId }, data: { recurrence: null } });
  }
});
const count = z.number().int().min(0).max(2_000_000_000).optional();
const body = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("approve"), /** `updatedAt` of the post the person read. */ seen: z.iso.datetime().transform((v) => new Date(v)).optional() }), z.strictObject({ action: z.literal("reject"), note: z.string().max(2000).optional() }), z.strictObject({ action: z.literal("retry") }),
  z.strictObject({ action: z.literal("mark_published"), url: httpUrl.optional() }),
  z.strictObject({ action: z.literal("metrics"), reach: count, impressions: count, likes: count, comments: count, shares: count, saves: count, clicks: count }),
]);
export const POST = route({ can: "review", body }, async ({ ctx, params, body }) => {
  if (!can(ctx.role, ["approve", "reject"].includes(body.action) ? "approve" : "write")) throw forbidden();
  switch (body.action) {
    case "approve": return reviewPost(ctx, params.id, true, undefined, body.seen);
    case "reject": return reviewPost(ctx, params.id, false, body.note);
    case "retry": return retryPost(ctx, params.id);
    case "mark_published": return markPublished(ctx, params.id, body.url);
    case "metrics": {
      const post = await prisma.scheduledPost.findFirst({ where: { id: params.id, workspaceId: ctx.workspace.id, status: "published" } });
      if (!post) throw notFound("Published post");
      const { action: _, ...values } = body;
      const data = { ...values, source: "manual", measuredAt: new Date() };
      await prisma.postMetric.upsert({ where: { postId: post.id }, create: { postId: post.id, ...data }, update: data });
    }
  }
});
