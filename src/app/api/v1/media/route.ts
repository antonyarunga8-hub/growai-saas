import { pageArgs, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { randomToken } from "@/lib/crypto";
import { putFile, sniff } from "@/lib/storage";

const MAX = 25 * 1024 * 1024;
export const GET = route({ can: "read" }, async ({ ctx, query }) => {
  const workspaceId = ctx.workspace.id;
  const { page, ...args } = pageArgs(query);
  const q = query.get("q")?.slice(0, 100);
  const where = { workspaceId, ...(query.get("kind") && { kind: query.get("kind")! }), ...(query.get("folder") && { folder: query.get("folder")! }), ...(q && { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { tags: { has: q } }, { altText: { contains: q, mode: "insensitive" as const } }] }) };
  const [items, total, folders, used] = await Promise.all([
    prisma.mediaAsset.findMany({ where, orderBy: { createdAt: "desc" }, ...args, omit: { storageKey: true } }), prisma.mediaAsset.count({ where }),
    prisma.mediaAsset.findMany({ where: { workspaceId, folder: { not: null } }, distinct: ["folder"], select: { folder: true }, orderBy: { folder: "asc" } }),
    prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true }, where: { workspaceId } }),
  ]);
  return { items, total, page, folders: folders.map((f) => f.folder), usedBytes: used._sum.sizeBytes ?? 0, limitBytes: ctx.limits.storageMb * 1048576 };
});
export const POST = route({ can: "write", rate: [60, 600] }, async ({ ctx, req }) => {
  if (Number(req.headers.get("content-length") ?? 0) > MAX + 10_000) throw new ApiError(413, "Files can be up to 25 MB", "too_large");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new ApiError(400, "Choose a file to upload", "invalid");
  if (file.size > MAX) throw new ApiError(413, "Files can be up to 25 MB", "too_large");
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) throw new ApiError(415, "Upload a JPEG, PNG, GIF, WebP, MP4 or PDF", "unsupported_type");
  const workspaceId = ctx.workspace.id;
  const used = (await prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true }, where: { workspaceId } }))._sum.sizeBytes ?? 0;
  if (used + file.size > ctx.limits.storageMb * 1048576) throw new ApiError(402, "Your media library is full. Delete files or upgrade.", "plan_limit");
  const storageKey = `${workspaceId}/${randomToken(18)}.${type.ext}`;
  await putFile(storageKey, bytes, type.mime);
  return prisma.mediaAsset.create({ data: { workspaceId, name: file.name.slice(0, 200), kind: type.kind, mimeType: type.mime, sizeBytes: file.size, storageKey, folder: String(form.get("folder") ?? "").trim().slice(0, 80) || null }, omit: { storageKey: true } });
});
