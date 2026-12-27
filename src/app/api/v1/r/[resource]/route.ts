import { z } from "zod";
import { pageArgs, route } from "@/lib/http";
import { createRecord, getResource, listRecords, recordsToCsv } from "@/lib/resources/engine";
import { objectiveProgress } from "@/lib/analytics";

export const GET = route({ can: "review" }, async ({ ctx, params, query }) => {
  const def = getResource(params.resource, ctx, "read");
  if (query.get("format") === "csv") {
    const { items } = await listRecords(def, ctx, query, { take: 5000, skip: 0 });
    return new Response(`\uFEFF${recordsToCsv(def, items)}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${def.key}.csv"` } });
  }
  const { page, ...args } = pageArgs(query, 200);
  const { items, total } = await listRecords(def, ctx, query, args);
  if (def.key === "objectives") for (const item of items) item.progress = await objectiveProgress(item as never);
  return { items, total, page, pageSize: args.take };
});
export const POST = route({ can: "write", body: z.record(z.string(), z.unknown()) }, ({ ctx, params, body }) => createRecord(getResource(params.resource, ctx, "write"), ctx, body));
