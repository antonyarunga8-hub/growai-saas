import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError, forbidden, notFound } from "@/lib/errors";
import { can, type Action } from "@/lib/permissions";
import { getRecord, getResource, updateRecord } from "@/lib/resources/engine";
import { notifyWorkspace } from "@/lib/notify";
import { emitEvent } from "@/lib/automation/events";

export const GET = route({ can: "review" }, async ({ ctx, params }) => {
  const record = await getRecord(getResource("content", ctx, "read"), ctx, params.id);
  return { record, reviews: await prisma.contentReview.findMany({ where: { contentItemId: record.id }, orderBy: { createdAt: "desc" }, take: 100 }), versions: await prisma.contentVersion.findMany({ where: { contentItemId: record.id }, orderBy: { version: "desc" }, take: 100 }) };
});

const MOVES: Record<string, { from: string[]; to: string; needs: Action }> = {
  submit: { from: ["draft", "changes_requested"], to: "in_review", needs: "write" },
  approve: { from: ["in_review"], to: "approved", needs: "approve" },
  request_changes: { from: ["in_review"], to: "changes_requested", needs: "approve" },
  archive: { from: ["draft", "changes_requested", "approved", "published"], to: "archived", needs: "write" },
  reopen: { from: ["archived"], to: "draft", needs: "write" },
};
const body = z.discriminatedUnion("action", [
  z.strictObject({ action: z.enum(["submit", "approve", "request_changes", "archive", "reopen"]), note: z.string().trim().max(2000).optional(), version: z.number().int().optional() }),
  z.strictObject({ action: z.literal("restore"), version: z.number().int() }),
]);
export const POST = route({ can: "review", body }, async ({ ctx, params, body }) => {
  const def = getResource("content", ctx, "read");
  const item = await getRecord(def, ctx, params.id);
  if (body.action === "restore") {
    if (!can(ctx.role, "write")) throw forbidden();
    const v = await prisma.contentVersion.findUnique({ where: { contentItemId_version: { contentItemId: item.id, version: body.version } } });
    if (!v) throw notFound("Version");
    return updateRecord(def, ctx, item.id, { title: v.title, body: v.body });
  }
  const move = MOVES[body.action];
  if (!can(ctx.role, move.needs)) throw forbidden();
  // Approving is approval of the exact words the reviewer read.
  if (body.action === "approve" && body.version !== undefined && body.version !== item.version) throw new ApiError(409, "This was edited after you opened it. Review the new version first.", "conflict");
  const { count } = await prisma.contentItem.updateMany({
    where: { id: item.id, workspaceId: ctx.workspace.id, status: { in: move.from }, version: item.version as number },
    data: { status: move.to, reviewNote: body.note ?? null, ...(body.action === "approve" ? { approvedById: ctx.user.id, approvedAt: new Date() } : {}) },
  });
  if (!count) throw new ApiError(409, `Content that is ${String(item.status).replace("_", " ")} cannot do that`, "invalid_state");
  await prisma.contentReview.create({ data: { contentItemId: item.id, action: body.action, version: item.version as number, note: body.note, createdById: ctx.user.id } });
  const href = `/dashboard/cms/content?id=${item.id}`;
  if (body.action === "submit") {
    await notifyWorkspace(ctx.workspace.id, { category: "publishing", title: `Review requested: ${item.title}`, href }, ["OWNER", "ADMIN", "CLIENT"]);
    await emitEvent(ctx.workspace.id, "content.submitted", `content:${item.id}:${item.version}`, { contentItemId: item.id, title: item.title, platform: item.platform });
  } else if (move.needs === "approve") {
    if (body.action === "approve") await emitEvent(ctx.workspace.id, "content.approved", `content-approved:${item.id}:${item.version}`, { contentItemId: item.id, title: item.title, platform: item.platform });
    await notifyWorkspace(ctx.workspace.id, { category: "publishing", title: `${body.action === "approve" ? "Approved" : "Changes requested"}: ${item.title}`, body: body.note, href }, ["OWNER", "ADMIN", "EDITOR"]);
  }
  return getRecord(def, ctx, item.id);
});
