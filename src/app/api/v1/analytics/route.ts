import { z } from "zod";
import { route } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { PLATFORMS } from "@/lib/platforms";
import { overview, recommendations, recordMetrics } from "@/lib/analytics";
import { DAY, utcDay } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

export const GET = route({ can: "read" }, async ({ ctx, query }) => {
  const days = Math.min(365, Math.max(7, Number(query.get("days")) || 30));
  const end = new Date();
  const data = await overview(ctx.workspace.id, new Date(utcDay(end).getTime() - days * DAY), end);
  return { ...data, recommendations: await recommendations(ctx.workspace.id, data) };
});
const n = z.number().int().min(0).max(2_000_000_000).optional();
const row = z.strictObject({ platform: z.enum(PLATFORMS), date: z.iso.date(), followers: n, reach: n, impressions: n, engagements: n, profileVisits: n, watchMinutes: n, retentionPct: z.number().min(0).max(100).optional() });
/** Figures typed in or imported from a platform's own export. Never overwrites API-sourced days. */
export const POST = route({ can: "write", body: z.strictObject({ source: z.enum(["manual", "csv"]).default("manual"), rows: z.array(row).min(1).max(1000) }) }, async ({ ctx, body }) => {
  let saved = 0, skipped = 0;
  for (const { platform, date, ...values } of body.rows) {
    const day = new Date(`${date}T00:00:00Z`);
    if (day.getTime() > Date.now() + DAY) throw new ApiError(400, `${date} is in the future`, "invalid");
    const existing = await prisma.metricSnapshot.findUnique({ where: { workspaceId_platform_date: { workspaceId: ctx.workspace.id, platform, date: day } } });
    if (existing?.source === "api") { skipped++; continue; }
    if (await recordMetrics(ctx.workspace.id, platform, day, body.source, values)) saved++;
  }
  return { saved, skipped };
});
