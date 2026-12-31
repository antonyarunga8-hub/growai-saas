import { pageArgs, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const GET = route({ can: "read" }, async ({ ctx, query }) => {
  const { page, ...args } = pageArgs(query);
  const q = query.get("q")?.slice(0, 100);
  const where = { workspaceId: ctx.workspace.id, ...(query.get("tool") && { tool: query.get("tool")! }), ...(query.get("favorite") === "true" && { favorite: true }), ...(q && { title: { contains: q, mode: "insensitive" as const } }) };
  const [items, total] = await Promise.all([prisma.generation.findMany({ where, orderBy: { createdAt: "desc" }, ...args }), prisma.generation.count({ where })]);
  return { items, total, page };
});
