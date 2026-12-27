import type { SocialAccount } from "@prisma/client";
import { prisma, json } from "../prisma";
import { decrypt, encrypt } from "../crypto";
import type { Platform } from "../platforms";
import { ADAPTERS, AuthError, type AccountRef, type ConnectedProfile } from "./adapters";

const aad = (a: { workspaceId: string; platform: string; externalId: string }) => `${a.workspaceId}:${a.platform}:${a.externalId}`;

export async function saveAccount(workspaceId: string, platform: Platform, p: ConnectedProfile) {
  const key = { workspaceId, platform, externalId: p.externalId };
  const data = {
    handle: p.handle, displayName: p.displayName, avatarUrl: p.avatarUrl, scopes: p.scopes ?? [], meta: json(p.meta ?? {}),
    accessTokenEnc: encrypt(p.accessToken, aad(key)), refreshTokenEnc: p.refreshToken ? encrypt(p.refreshToken, aad(key)) : null,
    tokenExpiresAt: p.expiresIn ? new Date(Date.now() + p.expiresIn * 1000) : null, status: "connected", lastError: null,
  };
  return prisma.socialAccount.upsert({ where: { workspaceId_platform_externalId: key }, create: { ...key, ...data }, update: data });
}

/** Decrypts credentials, refreshing them first when they are about to lapse. */
export async function openAccount(account: SocialAccount): Promise<AccountRef> {
  if (!account.accessTokenEnc) throw new AuthError("This account is disconnected. Reconnect it to continue.");
  let accessToken = decrypt(account.accessTokenEnc, aad(account));
  const refresh = ADAPTERS[account.platform as Platform].refresh;
  const threshold = account.platform === "Threads" ? 7 * 86_400_000 : 5 * 60_000;
  if (account.tokenExpiresAt && account.tokenExpiresAt.getTime() - Date.now() < threshold) {
    if (!refresh || !account.refreshTokenEnc) {
      if (account.tokenExpiresAt < new Date()) throw new AuthError("Access has expired. Reconnect the account.");
    } else {
      const t = await refresh(decrypt(account.refreshTokenEnc, aad(account)));
      accessToken = t.accessToken;
      await prisma.socialAccount.update({
        where: { id: account.id },
        data: { accessTokenEnc: encrypt(t.accessToken, aad(account)), ...(t.refreshToken && { refreshTokenEnc: encrypt(t.refreshToken, aad(account)) }), tokenExpiresAt: t.expiresIn ? new Date(Date.now() + t.expiresIn * 1000) : null, status: "connected" },
      });
    }
  }
  return { externalId: account.externalId, handle: account.handle, accessToken, meta: account.meta as Record<string, unknown> };
}

export const markAccountError = (id: string, error: unknown) =>
  prisma.socialAccount.updateMany({ where: { id }, data: { status: error instanceof AuthError ? "expired" : "error", lastError: (error as Error).message.slice(0, 500) } });

/** Everything about an account except its credentials. */
export const publicAccount = ({ accessTokenEnc: _a, refreshTokenEnc: _r, ...rest }: SocialAccount) => rest;
