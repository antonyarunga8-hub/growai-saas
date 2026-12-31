import { z } from "zod";
import { importContacts } from "@/lib/contact-import";
import { route } from "@/lib/http";

export const POST = route({ can: "write", rate: [20, 600], body: z.strictObject({ csv: z.string().min(1).max(1_500_000), dryRun: z.boolean().default(false) }) }, ({ ctx, body }) => importContacts(ctx, body.csv, body.dryRun));
