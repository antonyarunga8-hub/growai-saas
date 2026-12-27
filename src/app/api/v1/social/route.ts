import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { PLATFORMS } from "@/lib/platforms";
import { CAPABILITIES } from "@/lib/social/capabilities";
import { platformCredentials } from "@/lib/social/adapters";
import { publicAccount } from "@/lib/social/accounts";

export const GET = route({ can: "read" }, async ({ ctx }) => ({
  accounts: (await prisma.socialAccount.findMany({ where: { workspaceId: ctx.workspace.id }, orderBy: { createdAt: "asc" } })).map(publicAccount),
  limit: ctx.limits.socialAccounts,
  platforms: PLATFORMS.map((platform) => { const { env: _, ...capability } = CAPABILITIES[platform]; return { platform, ...capability, configured: Boolean(platformCredentials(platform)) }; }),
}));
