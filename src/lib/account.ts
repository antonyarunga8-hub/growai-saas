import { prisma } from "./prisma";
import { deleteFile } from "./storage";
import { getStripe } from "./stripe";
import { audit } from "./audit";
import { publicAccount } from "./social/accounts";

export async function deleteWorkspaceFiles(workspaceId: string) {
  for (const a of await prisma.mediaAsset.findMany({ where: { workspaceId }, select: { storageKey: true } })) {
    await deleteFile(a.storageKey).catch((e) => console.error(JSON.stringify({ level: "error", scope: "storage", key: a.storageKey, message: (e as Error).message })));
  }
}
/** Erases the person, every workspace they own and its files. Billing is stopped first: if that fails, nothing is deleted. */
export async function deleteAccount(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { ownedWorkspaces: { select: { id: true } } } });
  if (user.stripeSubscriptionId) await getStripe().subscriptions.cancel(user.stripeSubscriptionId);
  for (const w of user.ownedWorkspaces) await deleteWorkspaceFiles(w.id);
  await prisma.$transaction([
    // Work done in somebody else's workspace belongs to that workspace, so it passes to the owner instead of being erased.
    prisma.$executeRaw`UPDATE "ScheduledPost" p SET "userId" = w."ownerId" FROM "Workspace" w WHERE w."id" = p."workspaceId" AND p."userId" = ${userId} AND w."ownerId" <> ${userId}`,
    prisma.$executeRaw`UPDATE "Generation" g SET "userId" = w."ownerId" FROM "Workspace" w WHERE w."id" = g."workspaceId" AND g."userId" = ${userId} AND w."ownerId" <> ${userId}`,
    prisma.$executeRaw`UPDATE "BioPage" b SET "userId" = w."ownerId" FROM "Workspace" w WHERE w."id" = b."workspaceId" AND b."userId" = ${userId} AND w."ownerId" <> ${userId}`,
    prisma.user.delete({ where: { id: userId } }),
  ]);
  await audit({ userId, category: "data", action: "account.deleted" });
}
export async function exportAccount(userId: string) {
  const { passwordHash: _p, sessionVersion: _s, mfaSecretEnc: _m, mfaRecovery: _r, ...user } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { memberships: { include: { workspace: { select: { name: true } } } }, notifications: true, lessonProgress: true, tutorials: true, payments: true, tickets: { include: { messages: true } }, captions: true, ideas: true, growthPlans: true, replyTemplates: true },
  });
  const workspaces = await prisma.workspace.findMany({ where: { ownerId: userId }, include: {
    socialAccounts: true, generations: true, posts: { include: { results: true, metric: true } }, bioPage: { include: { links: true } }, companies: true, contacts: true, deals: true, activities: true, tasks: true, segments: true, campaigns: true, deliverables: true, supportRequests: true, products: true, orders: true, affiliateLinks: true, contentItems: { include: { versions: true, reviews: true } }, marketingQuarters: { include: { pillars: true, channels: true, reviews: true } }, briefs: true, agentTasks: true, agentSettings: true, revisions: true, webhookEndpoints: { select: { id: true, name: true, direction: true, url: true, createdAt: true } }, mediaAssets: true, knowledgeDocs: true, templates: true, landingPages: true, conversations: { include: { messages: true } }, metricSnapshots: true, objectives: true, competitors: { include: { snapshots: true } }, marketingPlans: true, reports: true, workflows: { include: { runs: true } },
  } });
  return { exportedAt: new Date(), user, workspaces: workspaces.map((w) => ({ ...w, socialAccounts: w.socialAccounts.map(publicAccount) })) };
}
