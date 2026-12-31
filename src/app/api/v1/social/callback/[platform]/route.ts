import { NextResponse } from "next/server";
import { publicRoute } from "@/lib/http";
import { resolveContext, resolveUser } from "@/lib/context";
import { can } from "@/lib/permissions";
import { hmac, unsign } from "@/lib/crypto";
import { ADAPTERS } from "@/lib/social/adapters";
import { saveAccount } from "@/lib/social/accounts";
import { enqueue } from "@/lib/jobs/queue";
import { appUrl } from "@/lib/email";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { withinLimit } from "@/lib/plans";
import type { Platform } from "@/lib/platforms";

export const GET = publicRoute({ rate: [30, 600] }, async ({ req, params, query }) => {
  const back = (message: string, ok = false) => NextResponse.redirect(appUrl(`/dashboard/social?${ok ? "connected" : "error"}=${encodeURIComponent(message)}`));
  const state = unsign<{ uid: string; ws: string; platform: Platform; nonce: string }>(query.get("state"));
  const auth = await resolveUser(req);
  // The browser finishing the flow must belong to the person who started it.
  if (!state || !auth || auth.user.id !== state.uid || state.platform.toLowerCase() !== params.platform) return back("The connection request expired. Please try again.");
  const code = query.get("code");
  if (!code) return back("The connection was cancelled.");
  const ctx = await resolveContext(auth.user, auth.via, state.ws, true).catch(() => null);
  if (!ctx || !can(ctx.role, "manage")) return back("You no longer have permission to connect accounts in that workspace.");
  try {
    const profiles = await ADAPTERS[state.platform].exchange({ code, redirectUri: appUrl(`/api/v1/social/callback/${params.platform}`), verifier: hmac(`pkce:${state.nonce}`) });
    if (!profiles.length) return back(state.platform === "Instagram" ? "No professional Instagram account is linked to your Facebook Pages." : `No ${state.platform} account was found.`);
    let saved = 0;
    for (const p of profiles) {
      const known = await prisma.socialAccount.findUnique({ where: { workspaceId_platform_externalId: { workspaceId: ctx.workspace.id, platform: state.platform, externalId: p.externalId } } });
      if ((!known || known.status === "revoked") && !withinLimit(ctx.limits.socialAccounts, await prisma.socialAccount.count({ where: { workspaceId: ctx.workspace.id, status: { not: "revoked" } } }))) break;
      const account = await saveAccount(ctx.workspace.id, state.platform, p);
      await enqueue("sync_account", { accountId: account.id }, { maxAttempts: 3 });
      saved++;
    }
    await audit({ workspaceId: ctx.workspace.id, userId: ctx.user.id, category: "security", action: "social.connected", meta: { platform: state.platform, accounts: saved } });
    return back(saved < profiles.length ? `${state.platform} (${saved} of ${profiles.length}; your plan's account limit was reached)` : state.platform, true);
  } catch (error) {
    console.error(JSON.stringify({ level: "error", scope: "oauth", platform: state.platform, message: (error as Error).message }));
    return back(`${state.platform} did not complete the connection. Please try again.`);
  }
});
