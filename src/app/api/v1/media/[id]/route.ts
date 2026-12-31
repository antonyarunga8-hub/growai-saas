import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";
import { randomToken } from "@/lib/crypto";
import { deleteFile, fileResponse, openFile } from "@/lib/storage";
import type { Ctx } from "@/lib/context";

const find = async (ctx: Ctx, id: string) => (await prisma.mediaAsset.findFirst({ where: { id, workspaceId: ctx.workspace.id } })) ?? (() => { throw notFound("File"); })();
/** The file itself, for members of its workspace. */
export const GET = route({ can: "read" }, async ({ ctx, params }) => { const a = await find(ctx, params.id); return fileResponse(await openFile(a.storageKey), a.mimeType, a.name, false); });
export const PATCH = route({ can: "write", body: z.strictObject({
  name: z.string().trim().min(1).max(200).optional(), folder: z.string().trim().max(80).nullable().optional(), tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(), altText: z.string().trim().max(500).nullable().optional(),
  license: z.enum(["owned", "licensed", "creative_commons", "client_supplied", "unknown"]).optional(), licenseNotes: z.string().trim().max(1000).nullable().optional(), licenseExpiresAt: z.iso.date().transform((v) => new Date(v)).nullable().optional(), campaignId: z.string().nullable().optional(), public: z.boolean().optional(),
}) }, async ({ ctx, params, body: { public: isPublic, ...data } }) => {
  const a = await find(ctx, params.id);
  if (data.campaignId && !(await prisma.campaign.findFirst({ where: { id: data.campaignId, workspaceId: ctx.workspace.id } }))) throw notFound("Campaign");
  return prisma.mediaAsset.update({ where: { id: a.id }, data: { ...data, ...(isPublic !== undefined && { publicKey: isPublic ? a.publicKey ?? randomToken(24) : null }) }, omit: { storageKey: true } });
});
export const DELETE = route({ can: "write" }, async ({ ctx, params }) => {
  const a = await find(ctx, params.id);
  await prisma.mediaAsset.delete({ where: { id: a.id } });
  await deleteFile(a.storageKey);
});
