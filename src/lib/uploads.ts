import { ApiError } from "./errors";
import { enqueue } from "./jobs/queue";
import { prisma } from "./prisma";
import { deleteFile, getFile, putFile } from "./storage";
import type { Ctx } from "./context";

/** Some hosts refuse large requests (Vercel: 4.5 MB), so clients send bigger files in parts of this size. */
export const PART_BYTES = 4 * 1024 * 1024;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_PARTS = Math.ceil(MAX_FILE_BYTES / PART_BYTES);
export const tooLarge = () => new ApiError(413, "Files can be up to 25 MB", "too_large");
const incomplete = () => new ApiError(400, "The upload did not finish. Please try again.", "invalid");

/** Unfinished uploads one person may have in a workspace. */
export const MAX_OPEN = 5;
const cleanUp = (keys: string[]) => `upload:${keys[0]}:`;

/** The person and workspace are part of the key, so nobody can add to or claim someone else's upload. */
function partKeys(ctx: Ctx, uploadId: string) {
  if (!/^[a-f0-9-]{32,36}$/.test(uploadId)) throw new ApiError(400, "Invalid upload", "invalid");
  return Array.from({ length: MAX_PARTS }, (_, n) => `parts/${ctx.workspace.id}/${ctx.user.id}/${uploadId}/${n}`);
}
export async function requireSpace(ctx: Ctx, bytes: number) {
  const used = (await prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true }, where: { workspaceId: ctx.workspace.id } }))._sum.sizeBytes ?? 0;
  if (used + bytes > ctx.limits.storageMb * 1048576) throw new ApiError(402, "Your media library is full. Delete files or upgrade.", "plan_limit");
}
export async function savePart(ctx: Ctx, uploadId: string, part: number, bytes: Buffer) {
  const keys = partKeys(ctx, uploadId);
  if (!Number.isInteger(part) || part < 0) throw new ApiError(400, "Invalid upload", "invalid");
  if (part >= MAX_PARTS || bytes.length > PART_BYTES) throw tooLarge();
  if (!bytes.length) throw incomplete();
  await requireSpace(ctx, bytes.length);
  // Queued before the first write, so an upload that is abandoned is always cleared. The hour is part of the name:
  // the clean-up for this hour runs after it, so a part sent again after an earlier clean-up is cleared as well.
  const dedupeKey = `${cleanUp(keys)}${Math.floor(Date.now() / 3_600_000)}`;
  if (await enqueue("clear_upload", { keys }, { dedupeKey, runAt: new Date(Date.now() + 3_600_000) })) {
    // Parts are not in the library yet, so its size limit does not see them.
    const open = await prisma.job.count({ where: { type: "clear_upload", status: "queued", dedupeKey: { startsWith: `upload:parts/${ctx.workspace.id}/${ctx.user.id}/` } } });
    if (open > MAX_OPEN) { await prisma.job.deleteMany({ where: { dedupeKey } }); throw new ApiError(429, "Too many unfinished uploads. Finish them, or try again in an hour.", "rate_limited"); }
  }
  await putFile(keys[part], bytes, "application/octet-stream");
}
export async function joinParts(ctx: Ctx, uploadId: string, count: number) {
  const keys = partKeys(ctx, uploadId);
  if (!Number.isInteger(count) || count < 1 || count > MAX_PARTS) throw incomplete();
  const parts = await Promise.all(keys.slice(0, count).map((key) => getFile(key).catch((e) => { throw e.code === "ENOENT" || e.name === "NoSuchKey" ? incomplete() : e; })));
  return Buffer.concat(parts);
}
export const clearParts = (keys: string[]) => Promise.all(keys.map(deleteFile));
export async function clearUpload(ctx: Ctx, uploadId: string) {
  const keys = partKeys(ctx, uploadId);
  await clearParts(keys);
  await prisma.job.deleteMany({ where: { type: "clear_upload", status: "queued", dedupeKey: { startsWith: cleanUp(keys) } } });
}

let free = 2;
const waiting: (() => void)[] = [];
/** Joining holds a whole file in memory. Two at a time fit in a small server; the rest wait their turn. */
export async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (free > 0) free--;
  else await new Promise<void>((go) => waiting.push(go));
  try { return await work(); } finally { const next = waiting.shift(); if (next) next(); else free++; }
}
