import { pageArgs, readLimited, route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { randomToken } from "@/lib/crypto";
import type { Ctx } from "@/lib/context";
import { putFile, sniff } from "@/lib/storage";
import { clearUpload, inTurn, joinParts, MAX_FILE_BYTES, PART_BYTES, requireSpace, tooLarge } from "@/lib/uploads";

export const GET = route({ can: "read" }, async ({ ctx, query }) => {
  const workspaceId = ctx.workspace.id;
  const { page, ...args } = pageArgs(query);
  const q = query.get("q")?.slice(0, 100);
  const where = { workspaceId, ...(query.get("kind") && { kind: { in: query.get("kind")!.split(",") } }), ...(query.get("folder") && { folder: query.get("folder")! }), ...(q && { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { tags: { has: q } }, { altText: { contains: q, mode: "insensitive" as const } }] }) };
  const [items, total, folders, used] = await Promise.all([
    prisma.mediaAsset.findMany({ where, orderBy: { createdAt: "desc" }, ...args, omit: { storageKey: true } }), prisma.mediaAsset.count({ where }),
    prisma.mediaAsset.findMany({ where: { workspaceId, folder: { not: null } }, distinct: ["folder"], select: { folder: true }, orderBy: { folder: "asc" } }),
    prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true }, where: { workspaceId } }),
  ]);
  return { items, total, page, folders: folders.map((f) => f.folder), usedBytes: used._sum.sizeBytes ?? 0, limitBytes: ctx.limits.storageMb * 1048576 };
});
/** Takes a `file` of up to PART_BYTES, or the `uploadId`, `parts` and `name` of one already sent to `/media/parts`. */
export const POST = route({ can: "write", rate: [60, 600] }, async ({ ctx, req }) => {
  const raw = await readLimited(req, PART_BYTES + 10_000);
  const form = await new Response(raw, { headers: { "Content-Type": req.headers.get("content-type") ?? "" } }).formData().catch(() => { throw new ApiError(400, "Send the file as a form", "invalid"); });
  return typeof form.get("uploadId") === "string" ? inTurn(() => store(ctx, form)) : store(ctx, form);
});
async function store(ctx: Ctx, form: FormData) {
  const file = form.get("file"), uploadId = form.get("uploadId");
  let bytes: Buffer, name: string;
  if (typeof uploadId === "string") {
    bytes = await joinParts(ctx, uploadId, Number(form.get("parts")));
    name = String(form.get("name") ?? "");
  } else {
    if (!(file instanceof File) || !file.size) throw new ApiError(400, "Choose a file to upload", "invalid");
    bytes = Buffer.from(await file.arrayBuffer());
    name = file.name;
  }
  if (bytes.length > MAX_FILE_BYTES) throw tooLarge();
  const type = sniff(bytes);
  if (!type) throw new ApiError(415, "Upload a JPEG, PNG, GIF, WebP, MP4 or PDF", "unsupported_type");
  await requireSpace(ctx, bytes.length);
  const workspaceId = ctx.workspace.id;
  const storageKey = `${workspaceId}/${randomToken(18)}.${type.ext}`;
  await putFile(storageKey, bytes, type.mime);
  const asset = await prisma.mediaAsset.create({ data: { workspaceId, name: name.slice(0, 200) || `Upload.${type.ext}`, kind: type.kind, mimeType: type.mime, sizeBytes: bytes.length, storageKey, folder: String(form.get("folder") ?? "").trim().slice(0, 80) || null }, omit: { storageKey: true } });
  // The file is safe by now; if this fails, the queued clean-up removes the parts.
  if (typeof uploadId === "string") await clearUpload(ctx, uploadId).catch(() => {});
  return asset;
}
