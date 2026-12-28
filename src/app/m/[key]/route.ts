import { publicRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";
import { fileResponse, openFile } from "@/lib/storage";

/** Media its owner chose to share. Instagram and Threads fetch images from a public address like this. */
export const GET = publicRoute({ rate: [300, 60] }, async ({ params }) => {
  const a = await prisma.mediaAsset.findUnique({ where: { publicKey: params.key } });
  if (!a) throw notFound("File");
  return fileResponse(await openFile(a.storageKey), a.mimeType, a.name, true);
});
