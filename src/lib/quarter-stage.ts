import { prisma } from "./prisma";

export const BRIEF_STAGES = ["planned", "drafting", "in_review", "approved", "scheduled", "published", "failed"] as const;
export type BriefStage = (typeof BRIEF_STAGES)[number];
interface StageInput { contentItem?: { status: string } | null; posts: { status: string }[] }

/** Where a brief stands, read from its real draft and posts. Nobody can mark a brief as published by hand. */
export function briefStage({ contentItem, posts }: StageInput): BriefStage {
  const has = (...s: string[]) => posts.some((p) => s.includes(p.status));
  if (has("published")) return "published";
  if (has("scheduled", "publishing", "pending_approval", "needs_manual")) return "scheduled";
  if (has("failed")) return "failed";
  if (!contentItem) return "planned";
  return contentItem.status === "in_review" ? "in_review" : ["approved", "published"].includes(contentItem.status) ? "approved" : "drafting";
}

type BriefRow = { id: string; contentItemId: string | null; stage?: BriefStage; post?: unknown };
/** Adds `stage` and the latest post to brief rows. */
export async function withStages<T extends BriefRow>(rows: T[]) {
  const ids = rows.flatMap((r) => r.contentItemId ?? []);
  const items = ids.length ? await prisma.contentItem.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, posts: { select: { id: true, status: true, scheduledAt: true, publishedAt: true, externalUrl: true }, orderBy: { createdAt: "desc" } } } }) : [];
  for (const r of rows) {
    const item = items.find((i) => i.id === r.contentItemId);
    r.stage = briefStage({ contentItem: item, posts: item?.posts ?? [] });
    r.post = item?.posts[0] ?? null;
  }
  return rows as (T & { stage: BriefStage })[];
}
