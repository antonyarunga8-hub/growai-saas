import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, notFound } from "@/lib/errors";
import { publicStatsAvailable } from "@/lib/social/adapters";
import { enqueue } from "@/lib/jobs/queue";
import { competitorInsights } from "@/lib/competitors";
import { utcDay } from "@/lib/dates";

export const GET = route({ can: "read" }, async ({ ctx }) => ({ ...(await competitorInsights(ctx.workspace.id)), autoSync: publicStatsAvailable("YouTube") }));
const n = z.number().int().min(0).max(2_000_000_000).optional();
export const POST = route({ can: "write", rate: [30, 600], body: z.discriminatedUnion("action", [z.strictObject({ action: z.literal("sync"), id: z.string() }), z.strictObject({ action: z.literal("record"), id: z.string(), followers: n, posts: n, views: n })]) }, async ({ ctx, body }) => {
  const c = await prisma.competitor.findFirst({ where: { id: body.id, workspaceId: ctx.workspace.id } });
  if (!c) throw notFound("Competitor");
  if (body.action === "sync") {
    if (!publicStatsAvailable(c.platform)) throw new ApiError(400, c.platform === "YouTube" ? "YouTube public data is not configured on this server" : `${c.platform} has no public statistics API. Record the figures by hand.`, "unsupported");
    await enqueue("sync_competitor", { competitorId: c.id }, { maxAttempts: 2 });
    return;
  }
  const data = { followers: body.followers, posts: body.posts, views: body.views, source: "manual" };
  await prisma.competitorSnapshot.upsert({ where: { competitorId_date: { competitorId: c.id, date: utcDay() } }, create: { competitorId: c.id, workspaceId: ctx.workspace.id, date: utcDay(), ...data }, update: data });
});
