import { z } from "zod";
import { route } from "@/lib/http";
import { generate } from "@/lib/ai/generate";

export const maxDuration = 120;
export const POST = route({ can: "write", body: z.record(z.string(), z.unknown()) }, ({ ctx, params, body }) => generate(ctx, params.tool, body));
