import { z } from "zod";
import { httpUrl, route } from "@/lib/http";
import { PLATFORMS } from "@/lib/platforms";
import { adaptBrief, draftFromBrief, scheduleBrief } from "@/lib/quarter";

export const POST = route({ can: "write", body: z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("draft") }),
  z.strictObject({ action: z.literal("adapt"), platforms: z.array(z.enum(PLATFORMS)).min(1).max(8) }),
  z.strictObject({ action: z.literal("schedule"), scheduledAt: z.iso.datetime({ offset: true }).transform((v) => new Date(v)).optional(), mode: z.enum(["auto", "reminder"]).optional(), socialAccountId: z.string().max(60).nullable().optional(), mediaUrl: httpUrl.nullable().optional() }),
]) }, ({ ctx, params, body }) => {
  const { action, ...o } = body;
  return action === "draft" ? draftFromBrief(ctx, params.id) : body.action === "adapt" ? adaptBrief(ctx, params.id, body.platforms) : scheduleBrief(ctx, params.id, o as Parameters<typeof scheduleBrief>[2]);
});
