import { publicRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ACTIVE_WORKSPACE } from "@/lib/context";
import { notFound } from "@/lib/errors";
import { fileResponse, openFile } from "@/lib/storage";

/** Media its owner chose to share. Instagram, Facebook and Threads fetch files from a public address like this. A video's address ends in .mp4. */
export const GET = publicRoute({ rate: [300, 60] }, async ({ params }) => {
  const a = await prisma.mediaAsset.findUnique({ where: { publicKey: params.key.replace(/\.\w+$/, ""), workspace: ACTIVE_WORKSPACE } });
  if (!a) throw notFound("File");
  return fileResponse(await openFile(a.storageKey), a.mimeType, a.name, true);
});
