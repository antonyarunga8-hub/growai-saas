import { route } from "@/lib/http";
import { PART_BYTES, savePart, tooLarge } from "@/lib/uploads";

/** One piece of a large file. `POST /media` with the same `uploadId` joins and checks them. */
export const POST = route({ can: "write", rate: [240, 600] }, async ({ ctx, req, query }) => {
  if (Number(req.headers.get("content-length") ?? 0) > PART_BYTES) throw tooLarge();
  await savePart(ctx, query.get("uploadId") ?? "", Number(query.get("part") ?? NaN), Buffer.from(await req.arrayBuffer()));
});
