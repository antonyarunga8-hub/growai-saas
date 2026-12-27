import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";
import { toCsv } from "@/lib/resources/engine";
import type { ReportData } from "@/lib/reports";

export const GET = route({ can: "review" }, async ({ ctx, params, query }) => {
  const report = await prisma.report.findFirst({ where: { id: params.id, workspaceId: ctx.workspace.id } });
  if (!report || (report.type === "agency" && report.createdById !== ctx.user.id)) throw notFound("Report");
  if (query.get("format") !== "csv") return report;
  const d = report.data as unknown as ReportData;
  const sections = [
    toCsv(["Metric", "Value", "Previous period"], d.metrics.map((m) => [m.label, m.unit === "money" && m.value !== null ? m.value / 100 : m.value, m.unit === "money" && m.previous != null ? m.previous / 100 : m.previous])),
    ...d.tables.map((t) => `${toCsv([t.title], [])}\r\n${toCsv(t.columns, t.rows)}`),
  ];
  return new Response(`\uFEFF${sections.join("\r\n\r\n")}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${report.type}-report.csv"` } });
});
export const DELETE = route({ can: "write" }, async ({ ctx, params }) => {
  const { count } = await prisma.report.deleteMany({ where: { id: params.id, workspaceId: ctx.workspace.id } });
  if (!count) throw notFound("Report");
});
