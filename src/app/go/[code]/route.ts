import { NextResponse } from "next/server";
import { publicRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ACTIVE_WORKSPACE } from "@/lib/context";
import { notFound } from "@/lib/errors";
import { isBot, referrerHost, visitorHash } from "@/lib/public-pages";

/** Affiliate redirect. The destination is stored by the workspace, so this is not an open redirect. */
export const GET = publicRoute({ rate: [120, 60] }, async ({ req, params }) => {
  const link = await prisma.affiliateLink.findUnique({ where: { code: params.code, workspace: ACTIVE_WORKSPACE } });
  if (!link?.active) throw notFound("Link");
  if (!isBot(req)) await prisma.$transaction([
    prisma.affiliateLink.update({ where: { id: link.id }, data: { clicks: { increment: 1 } } }),
    prisma.pageEvent.create({ data: { workspaceId: link.workspaceId, surface: "affiliate", type: "click", targetId: link.id, visitorHash: visitorHash(req), referrer: referrerHost(req.headers.get("referer")) } }),
  ]);
  const url = new URL(link.destinationUrl);
  url.searchParams.set("ref", link.code);
  return NextResponse.redirect(url, 302);
});
