import { z } from "zod";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/lib/errors";
import { findTutorial, TUTORIALS, type Fact } from "@/lib/tutorials";

export const GET = route({}, async ({ ctx }) => {
  const w = { where: { workspaceId: ctx.workspace.id } };
  const [progress, accounts, drafts, posts, published, media, contacts, deals, campaigns, plans, briefs, assignments, workflows, metrics] = await Promise.all([
    prisma.tutorialProgress.findMany({ where: { userId: ctx.user.id }, select: { tutorialId: true, step: true, status: true, completedAt: true } }),
    prisma.socialAccount.count(w), prisma.contentItem.count(w), prisma.scheduledPost.count(w), prisma.scheduledPost.count({ where: { ...w.where, status: "published" } }), prisma.mediaAsset.count(w), prisma.contact.count(w), prisma.deal.count(w),
    prisma.campaign.count(w), prisma.marketingQuarter.count(w), prisma.contentBrief.count(w), prisma.agentTask.count(w), prisma.workflow.count(w), prisma.metricSnapshot.count(w),
  ]);
  const counts: Record<Fact, unknown> = { brand: ctx.workspace.niche, accounts, drafts, posts, published, media, contacts, deals, campaigns, plans, briefs, assignments, workflows, metrics, mfa: ctx.user.mfaEnabledAt };
  return { tutorials: TUTORIALS, progress, facts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Boolean(v)])) };
});
export const POST = route({ body: z.strictObject({ tutorialId: z.string().max(40), step: z.number().int().min(0).max(50), status: z.enum(["started", "dismissed", "completed"]) }) }, async ({ ctx, body: { tutorialId, step, status } }) => {
  const t = findTutorial(tutorialId);
  if (!t) throw notFound("Tour");
  const at = Math.min(step, t.steps.length - 1), key = { userId: ctx.user.id, tutorialId };
  // Taking a finished tour again does not undo having finished it.
  await prisma.tutorialProgress.upsert({ where: { userId_tutorialId: key }, create: { ...key, step: at, status, completedAt: status === "completed" ? new Date() : null }, update: { step: at, ...(status === "completed" && { status, completedAt: new Date() }) } });
  if (status !== "completed") await prisma.tutorialProgress.updateMany({ where: { ...key, status: { not: "completed" } }, data: { status } });
});
