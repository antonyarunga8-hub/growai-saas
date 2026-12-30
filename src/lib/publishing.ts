import type { ScheduledPost } from "@prisma/client";
import { prisma } from "./prisma";
import { ApiError, notFound } from "./errors";
import type { Ctx } from "./context";
import { can } from "./permissions";
import { withinLimit } from "./plans";
import { requireFlag } from "./flags";
import type { Platform } from "./platforms";
import { enqueue, PermanentError } from "./jobs/queue";
import { CAPABILITIES, composeText, isVideo, validatePost } from "./social/capabilities";
import { ADAPTERS, AuthError, UncertainError } from "./social/adapters";
import { openAccount, markAccountError } from "./social/accounts";
import { notifyWorkspace } from "./notify";
import { emitEvent } from "./automation/events";
import { isoDay, localDay, nextOccurrence } from "./dates";

export interface PostInput {
  content: string; platform: Platform; scheduledAt: Date; status?: "draft" | "scheduled"; title?: string | null; hashtags?: string | null; mediaUrl?: string | null; linkUrl?: string | null;
  mode?: "auto" | "reminder"; recurrence?: string | null; recurrenceUntil?: Date | null; reminderMinutes?: number | null; socialAccountId?: string | null; campaignId?: string | null; contentItemId?: string | null;
}
const ACTIVE = ["scheduled", "approved", "pending_approval"];
export const EDITABLE = ["draft", "pending_approval", "scheduled", "failed", "needs_manual"];

const libraryKey = (url?: string | null) => url?.match(/\/m\/([\w-]+)(?:\.\w+)?$/)?.[1];
/** Links to a library video end in .mp4, so everything that reads the post knows it is a video. */
async function withKind(workspaceId: string, url?: string | null) {
  const key = libraryKey(url);
  if (!url || !key || isVideo(url)) return url;
  const file = await prisma.mediaAsset.findFirst({ where: { publicKey: key, workspaceId }, select: { kind: true } });
  return file?.kind === "video" ? `${url}.mp4` : url;
}

async function assertLinks(ctx: Ctx, p: Partial<PostInput> & { platform: string; mode?: string }) {
  const workspaceId = ctx.workspace.id;
  if (p.campaignId && !(await prisma.campaign.findFirst({ where: { id: p.campaignId, workspaceId } }))) throw notFound("Campaign");
  if (p.contentItemId && !(await prisma.contentItem.findFirst({ where: { id: p.contentItemId, workspaceId } }))) throw notFound("Content");
  if (p.socialAccountId) {
    const account = await prisma.socialAccount.findFirst({ where: { id: p.socialAccountId, workspaceId } });
    if (!account) throw notFound("Social account");
    if (account.platform !== p.platform) throw new ApiError(400, `That account is on ${account.platform}, not ${p.platform}`, "invalid");
  } else if (p.mode === "auto") throw new ApiError(400, "Choose a connected account, or use a reminder instead", "invalid");
  const key = libraryKey(p.mediaUrl);
  const file = key && p.scheduledAt ? await prisma.mediaAsset.findFirst({ where: { publicKey: key, workspaceId, licenseExpiresAt: { lt: p.scheduledAt } } }) : null;
  if (file) throw new ApiError(400, `Your rights to "${file.name}" end on ${isoDay(file.licenseExpiresAt!)}, before this post goes out. Choose another file or date.`, "rights_expired");
}

/** Work that needs sign-off waits, unless its author is allowed to approve. */
const initialStatus = (ctx: Ctx, wanted: "draft" | "scheduled") => (wanted === "scheduled" && ctx.workspace.requireApproval && !can(ctx.role, "approve") ? "pending_approval" : wanted);

function assertValid(post: Parameters<typeof validatePost>[0], status: string) {
  const problems = status === "draft" ? [] : validatePost(post);
  if (problems.length) throw new ApiError(400, problems.join(" "), "invalid_post", problems);
}
async function assertQuota(ctx: Ctx, exceptId?: string) {
  const used = await prisma.scheduledPost.count({ where: { workspaceId: ctx.workspace.id, status: { in: ACTIVE }, id: { not: exceptId } } });
  if (!withinLimit(ctx.limits.scheduledPosts, used)) throw new ApiError(402, `Your plan includes ${ctx.limits.scheduledPosts} scheduled posts at a time. Upgrade for unlimited scheduling.`, "plan_limit");
}

export async function createPost(ctx: Ctx, input: PostInput) {
  const status = initialStatus(ctx, input.status ?? "scheduled");
  const mode = input.mode ?? "reminder";
  input = { ...input, mediaUrl: await withKind(ctx.workspace.id, input.mediaUrl) };
  if (status !== "draft" && input.scheduledAt.getTime() < Date.now() - 60_000) throw new ApiError(400, "Choose a time in the future", "invalid");
  assertValid({ ...input, mode }, status);
  await assertLinks(ctx, { ...input, mode });
  if (status !== "draft") await assertQuota(ctx);
  const post = await prisma.scheduledPost.create({ data: { ...input, mode, status, userId: ctx.user.id, workspaceId: ctx.workspace.id } });
  if (post.recurrence) await prisma.scheduledPost.update({ where: { id: post.id }, data: { seriesId: post.id } });
  if (status === "pending_approval") await requestApproval(post);
  return post;
}

const requestApproval = (post: ScheduledPost) =>
  notifyWorkspace(post.workspaceId, { category: "publishing", title: `${post.platform} post needs approval`, body: post.content.slice(0, 200), href: `/dashboard/calendar?post=${post.id}`, key: `approval:${post.id}:${post.updatedAt.getTime()}` }, ["OWNER", "ADMIN", "CLIENT"]);

export async function updatePost(ctx: Ctx, id: string, patch: Partial<PostInput>) {
  const post = await prisma.scheduledPost.findFirst({ where: { id, workspaceId: ctx.workspace.id } });
  if (!post) throw notFound("Post");
  if (!EDITABLE.includes(post.status)) throw new ApiError(409, `A ${post.status} post can no longer be edited`, "invalid_state");
  if (patch.mediaUrl) patch = { ...patch, mediaUrl: await withKind(ctx.workspace.id, patch.mediaUrl) };
  const next = { ...post, ...patch, platform: (patch.platform ?? post.platform) as Platform };
  const wanted = patch.status ?? (post.status === "draft" ? "draft" : "scheduled");
  const status = initialStatus(ctx, wanted);
  if (status !== "draft" && next.scheduledAt.getTime() < Date.now() - 60_000) throw new ApiError(400, "Choose a time in the future", "invalid");
  assertValid(next, status);
  await assertLinks(ctx, next as PostInput);
  if (status !== "draft" && !ACTIVE.includes(post.status)) await assertQuota(ctx, id);
  // The status guard stops an edit from racing the worker that is publishing this very post.
  const { count } = await prisma.scheduledPost.updateMany({ where: { id, status: post.status }, data: { ...patch, status, attempts: 0, lastError: null, approvedById: null, approvedAt: null } });
  if (!count) throw new ApiError(409, "This post changed while you were editing it. Reload and try again.", "conflict");
  const saved = await prisma.scheduledPost.findUniqueOrThrow({ where: { id } });
  if (status === "pending_approval") await requestApproval(saved);
  return saved;
}

export async function reviewPost(ctx: Ctx, id: string, approve: boolean, note?: string, seen?: Date) {
  // Approving would send it out at once, at a time nobody chose.
  if (approve && (await prisma.scheduledPost.count({ where: { id, workspaceId: ctx.workspace.id, status: "pending_approval", scheduledAt: { lt: new Date(Date.now() - 3_600_000) } } }))) throw new ApiError(409, "The planned time has passed. Someone on the team needs to choose a new time before this can be approved.", "invalid_state");
  const { count } = await prisma.scheduledPost.updateMany({
    where: { id, workspaceId: ctx.workspace.id, status: "pending_approval", updatedAt: seen },
    data: approve ? { status: "scheduled", approvedById: ctx.user.id, approvedAt: new Date(), lastError: null } : { status: "draft", lastError: note ? `Changes requested: ${note}` : "Changes requested" },
  });
  if (!count && seen && (await prisma.scheduledPost.count({ where: { id, workspaceId: ctx.workspace.id, status: "pending_approval" } }))) throw new ApiError(409, "This post was changed after you opened it. Read it again before you decide.", "conflict");
  if (!count) throw new ApiError(409, "This post is not waiting for approval", "invalid_state");
  await notifyWorkspace(ctx.workspace.id, { category: "publishing", title: approve ? "Post approved" : "Changes requested on a post", body: note, href: `/dashboard/calendar?post=${id}` }, ["OWNER", "ADMIN", "EDITOR"]);
}

export async function retryPost(ctx: Ctx, id: string) {
  const post = await prisma.scheduledPost.findFirst({ where: { id, workspaceId: ctx.workspace.id } });
  if (!post) throw notFound("Post");
  if (post.mode === "auto") await requireFlag("auto_publishing");
  const { count } = await prisma.scheduledPost.updateMany({ where: { id, status: "failed" }, data: { status: "scheduled", lastError: null } });
  if (!count) throw new ApiError(409, "Only failed posts can be retried", "invalid_state");
  await enqueue("publish_post", { postId: id }, { dedupeKey: `publish:${id}:retry:${post.updatedAt.getTime()}` });
}

export async function markPublished(ctx: Ctx, id: string, externalUrl?: string) {
  const post = await prisma.scheduledPost.findFirst({ where: { id, workspaceId: ctx.workspace.id, status: { in: ["needs_manual", "scheduled", "failed"] } } });
  const { count } = await prisma.scheduledPost.updateMany({ where: { id, workspaceId: ctx.workspace.id, status: post?.status ?? "" }, data: { status: "published", publishedAt: new Date(), externalUrl, lastError: null } });
  if (!count) throw new ApiError(409, "This post cannot be marked as published", "invalid_state");
  // Posted by hand before its time: the scheduler never reaches it, so the series continues from here.
  if (post!.status === "scheduled") await scheduleNext(post!);
  await published(post!);
}
/** What follows from a post being out, whoever put it there. */
async function published(post: ScheduledPost) {
  if (post.contentItemId) await prisma.contentItem.updateMany({ where: { id: post.contentItemId, status: "approved" }, data: { status: "published" } });
  await emitEvent(post.workspaceId, "post.published", `post-published:${post.id}`, { postId: post.id, title: post.title ?? post.content.slice(0, 60), platform: post.platform });
}

/** Creates the next post in a series. The unique (seriesId, scheduledAt) pair makes repeats harmless. */
export async function scheduleNext(post: ScheduledPost) {
  if (!post.recurrence || !post.seriesId) return;
  const { timezone } = await prisma.workspace.findUniqueOrThrow({ where: { id: post.workspaceId } });
  const first = await prisma.scheduledPost.findUnique({ where: { id: post.seriesId } });
  const anchor = localDay((first ?? post).scheduledAt, timezone);
  let at = nextOccurrence(post.scheduledAt, post.recurrence, timezone, anchor);
  while (at < new Date()) at = nextOccurrence(at, post.recurrence, timezone, anchor);
  if (post.recurrenceUntil && at > post.recurrenceUntil) return;
  const { content, platform, hashtags, userId, workspaceId, title, mediaUrl, linkUrl, mode, recurrence, recurrenceUntil, seriesId, reminderMinutes, socialAccountId, campaignId, contentItemId } = post;
  await prisma.scheduledPost.createMany({ data: [{ content, platform, hashtags, userId, workspaceId, title, mediaUrl, linkUrl, mode, recurrence, recurrenceUntil, seriesId, reminderMinutes, socialAccountId, campaignId, contentItemId, scheduledAt: at,
    // Approving one post of a series approves its repeats. Until then the repeats wait too.
    status: post.status === "pending_approval" ? "pending_approval" : "scheduled" }], skipDuplicates: true });
}

async function fail(post: ScheduledPost, error: string, outcome: "failed" | "uncertain") {
  await prisma.scheduledPost.update({ where: { id: post.id }, data: { status: "failed", lastError: error } });
  await prisma.publishResult.create({ data: { postId: post.id, attempt: post.attempts, outcome, error } });
  await scheduleNext(post);
  await notifyWorkspace(post.workspaceId, { category: "publishing", title: outcome === "uncertain" ? `Check your ${post.platform} account` : `${post.platform} post failed`, body: error, href: `/dashboard/calendar?post=${post.id}`, key: `post-failed:${post.id}:${post.attempts}` });
  await emitEvent(post.workspaceId, "post.failed", `post-failed:${post.id}:${post.attempts}`, { postId: post.id, title: post.title ?? post.content.slice(0, 60), platform: post.platform, error });
}
const UNCERTAIN = "We could not confirm whether this was posted. Check the platform before retrying, so it is not published twice.";

/**
 * Publishes at most once. The scheduled → publishing transition is the lock; a post found already in
 * "publishing" means an earlier worker died mid-call, so its outcome is unknown and a person decides.
 */
export async function publishPost(postId: string, lastAttempt: boolean) {
  const { count } = await prisma.scheduledPost.updateMany({ where: { id: postId, status: "scheduled", scheduledAt: { lte: new Date(Date.now() + 60_000) } }, data: { status: "publishing", attempts: { increment: 1 } } });
  const post = await prisma.scheduledPost.findUnique({ where: { id: postId }, include: { socialAccount: true, workspace: { select: { owner: { select: { suspendedAt: true } } } } } });
  if (!post) return;
  if (!count) {
    if (post.status === "publishing") await fail(post, UNCERTAIN, "uncertain");
    return; // edited, cancelled or already handled
  }
  if (post.workspace.owner.suspendedAt) return fail(post, "This workspace is suspended, so nothing is published from it.", "failed");
  if (post.mode !== "auto") {
    await prisma.scheduledPost.update({ where: { id: postId }, data: { status: "needs_manual" } });
    await prisma.publishResult.create({ data: { postId, attempt: post.attempts, outcome: "reminder" } });
    await scheduleNext(post);
    await notifyWorkspace(post.workspaceId, { category: "publishing", title: `Time to post on ${post.platform}`, body: post.content.slice(0, 200), href: `/dashboard/calendar?post=${post.id}`, key: `post-due:${post.id}:${post.scheduledAt.getTime()}` });
    return;
  }
  const publish = ADAPTERS[post.platform as Platform]?.publish;
  let result;
  try {
    if (!post.socialAccount) throw new PermanentError("The connected account was removed. Choose another account.");
    if (!publish) throw new PermanentError(`${post.platform} does not support automatic publishing here.`);
    const text = post.platform === "Facebook" && !post.mediaUrl ? composeText({ content: post.content, hashtags: post.hashtags, linkUrl: null }) : composeText(post);
    const mediaUrl = await withKind(post.workspaceId, post.mediaUrl), video = isVideo(mediaUrl);
    if (video && CAPABILITIES[post.platform as Platform].video !== "auto") throw new PermanentError(`${post.platform} videos cannot be published automatically here. Post it yourself, then mark it as published.`);
    result = await publish(await openAccount(post.socialAccount), { text, title: post.title, mediaUrl, video, linkUrl: post.linkUrl });
  } catch (error) {
    if (error instanceof AuthError && post.socialAccount) await markAccountError(post.socialAccount.id, error);
    if (error instanceof UncertainError) { await fail(post, `${UNCERTAIN} (${error.message})`, "uncertain"); return; }
    const message = (error as Error).message;
    if (error instanceof PermanentError || lastAttempt) { await fail(post, message, "failed"); throw new PermanentError(message); }
    await prisma.scheduledPost.update({ where: { id: postId }, data: { status: "scheduled", lastError: message } });
    await prisma.publishResult.create({ data: { postId, attempt: post.attempts, outcome: "failed", error: message } });
    throw error;
  }
  await prisma.scheduledPost.update({ where: { id: postId }, data: { status: "published", publishedAt: new Date(), externalId: result.externalId, externalUrl: result.url, lastError: null } });
  await prisma.publishResult.create({ data: { postId, attempt: post.attempts, outcome: "published", externalId: result.externalId, externalUrl: result.url } });
  await scheduleNext(post);
  await published(post);
}
