import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { notConfigured } from "./errors";

/** S3-compatible in production (AWS, R2, Supabase, Google Cloud Storage interoperability); local disk in development. */
export const s3Configured = () => Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
let client: S3Client | undefined;
const s3 = () => (client ??= new S3Client({
  region: process.env.S3_REGION || "auto", endpoint: process.env.S3_ENDPOINT || undefined, forcePathStyle: Boolean(process.env.S3_ENDPOINT),
  // The newer default checksums are not accepted by every S3-compatible service.
  requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
}));
export const storageConfigured = () => s3Configured() || process.env.NODE_ENV !== "production" || Boolean(process.env.STORAGE_DIR);

function localPath(key: string) {
  if (!storageConfigured()) throw notConfigured("File storage"); // container disks are wiped on deploy
  const root = resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR || "storage");
  const path = resolve(/* turbopackIgnore: true */ root, key);
  if (!path.startsWith(root + sep)) throw new Error("Invalid storage key");
  return path;
}
export async function putFile(key: string, body: Buffer, contentType: string) {
  if (s3Configured()) { await s3().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: contentType })); return; }
  const path = localPath(key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, body);
}
export async function getFile(key: string): Promise<Uint8Array> {
  if (!s3Configured()) return readFile(localPath(key));
  return (await s3().send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }))).Body!.transformToByteArray();
}
/** For sending to a browser. Streamed, because some hosts limit the size of a response held in memory. */
export async function openFile(key: string): Promise<ReadableStream> {
  if (!s3Configured()) return new Blob([new Uint8Array(await readFile(localPath(key)))]).stream();
  return (await s3().send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }))).Body!.transformToWebStream();
}
export async function deleteFile(key: string) {
  if (s3Configured()) await s3().send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
  else await rm(localPath(key), { force: true });
}

const ascii = (b: Buffer, start: number, end: number) => b.subarray(start, end).toString("latin1");
/** Decides the type from the bytes. The browser-supplied name and MIME type are not trusted; SVG and HTML are refused because they can run script. */
export function sniff(b: Buffer): { mime: string; kind: "image" | "video" | "document"; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", kind: "image", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))) return { mime: "image/png", kind: "image", ext: "png" };
  if (/^GIF8[79]a/.test(ascii(b, 0, 6))) return { mime: "image/gif", kind: "image", ext: "gif" };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return { mime: "image/webp", kind: "image", ext: "webp" };
  if (ascii(b, 4, 8) === "ftyp" && /^(isom|iso2|mp4|avc1|M4V|MSNV|dash|qt)/.test(ascii(b, 8, 12))) return { mime: "video/mp4", kind: "video", ext: "mp4" };
  if (ascii(b, 0, 5) === "%PDF-") return { mime: "application/pdf", kind: "document", ext: "pdf" };
  return null;
}
export const fileResponse = (body: ReadableStream, mime: string, name: string, isPublic: boolean) => new Response(body, { headers: {
  "Content-Type": mime, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
  "Content-Disposition": `${mime === "application/pdf" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name)}`,
  "Cache-Control": isPublic ? "public, max-age=3600" : "private, max-age=300",
} });
