import { z } from "zod";
import { route } from "@/lib/http";
import { prisma, json } from "@/lib/prisma";
import { notFound } from "@/lib/errors";

const body = z.strictObject({ favorite: z.boolean().optional(), output: z.record(z.string(), z.unknown()).refine((v) => JSON.stringify(v).length < 200_000, "Too large").optional() });
export const PATCH = route({ can: "write", body }, async ({ ctx, params, body }) => {
  const { count } = await prisma.generation.updateMany({ where: { id: params.id, workspaceId: ctx.workspace.id }, data: { ...(body.favorite !== undefined && { favorite: body.favorite }), ...(body.output && { output: json(body.output), editedAt: new Date() }) } });
  if (!count) throw notFound("Generation");
});
export const DELETE = route({ can: "write" }, async ({ ctx, params }) => {
  const { count } = await prisma.generation.deleteMany({ where: { id: params.id, workspaceId: ctx.workspace.id } });
  if (!count) throw notFound("Generation");
});
