import { readLimited, route } from "@/lib/http";
import { PART_BYTES, savePart } from "@/lib/uploads";

/** One piece of a large file. `POST /media` with the same `uploadId` joins and checks them. */
export const POST = route({ can: "write", rate: [240, 600] }, async ({ ctx, req, query }) => {
  await savePart(ctx, query.get("uploadId") ?? "", Number(query.get("part") ?? NaN), await readLimited(req, PART_BYTES));
});
