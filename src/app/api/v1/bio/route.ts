import { z } from "zod";
import { httpUrl, route } from "@/lib/http";
import { prisma, isUniqueViolation } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { BIO_THEMES } from "@/lib/bio-themes";
import { DAY } from "@/lib/dates";

const RESERVED = ["admin", "api", "dashboard", "growai", "login", "support", "help", "settings", "billing", "security", "official"];
const body = z.strictObject({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_-]{2,29}$/, "Use 3–30 lowercase letters, numbers, - or _").refine((v) => !RESERVED.includes(v), "That address is reserved"),
  name: z.string().trim().max(80).nullable().optional(), bio: z.string().trim().max(300).nullable().optional(), avatar: httpUrl.nullable().optional(),
  theme: z.enum(Object.keys(BIO_THEMES) as [string, ...string[]]).default("midnight"), accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#7c3aed"),
  published: z.boolean().default(true), leadCapture: z.boolean().default(false), leadPrompt: z.string().trim().max(140).nullable().optional(), showProducts: z.boolean().default(true),
  links: z.array(z.strictObject({ id: z.string().optional(), title: z.string().trim().min(1).max(100), url: httpUrl, emoji: z.string().trim().max(8).nullable().optional() })).max(50),
});
const include = { links: { orderBy: { order: "asc" } } } as const;

export const GET = route({ can: "read" }, async ({ ctx }) => {
  const workspaceId = ctx.workspace.id;
  const [page, clicks, totals] = await Promise.all([
    prisma.bioPage.findUnique({ where: { workspaceId }, include }),
    prisma.pageEvent.groupBy({ by: ["targetId"], where: { workspaceId, surface: "bio", type: "click" }, _count: true }),
    prisma.pageEvent.groupBy({ by: ["type"], where: { workspaceId, surface: "bio", createdAt: { gte: new Date(Date.now() - 30 * DAY) } }, _count: true }),
  ]);
  return { page, clicks: Object.fromEntries(clicks.map((c) => [c.targetId ?? "", c._count])), last30Days: Object.fromEntries(totals.map((t) => [t.type, t._count])) };
});
export const PUT = route({ can: "write", body }, async ({ ctx, body: { links, ...data } }) => {
  const workspaceId = ctx.workspace.id;
  try {
    return await prisma.$transaction(async (tx) => {
      const page = await tx.bioPage.upsert({ where: { workspaceId }, create: { ...data, workspaceId, userId: ctx.user.id }, update: data });
      // Keep ids of links that survive an edit, so their click history stays attached.
      const own = new Set((await tx.link.findMany({ where: { bioPageId: page.id }, select: { id: true } })).map((l) => l.id));
      const kept = links.filter((l) => l.id && own.has(l.id)).map((l) => l.id!);
      await tx.link.deleteMany({ where: { bioPageId: page.id, id: { notIn: kept } } });
      for (const [order, { id, ...l }] of links.entries()) {
        if (id && own.has(id)) await tx.link.update({ where: { id }, data: { ...l, order } });
        else await tx.link.create({ data: { ...l, order, bioPageId: page.id } });
      }
      return tx.bioPage.findUnique({ where: { id: page.id }, include });
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ApiError(409, "That address is taken", "conflict");
    throw e;
  }
});
