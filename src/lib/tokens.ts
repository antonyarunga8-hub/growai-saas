import { prisma } from "./prisma";
import { randomToken, sha256 } from "./crypto";
import { ApiError } from "./errors";
import { audit } from "./audit";

const ACCESS_MS = 60 * 60_000, REFRESH_MS = 60 * 24 * 60 * 60_000;

export async function issueTokens(userId: string, name?: string, familyId = randomToken(12)) {
  const access = `gat_${randomToken()}`, refresh = `grt_${randomToken()}`;
  await prisma.apiToken.createMany({ data: [
    { userId, kind: "access", name, familyId, prefix: access.slice(0, 8), tokenHash: sha256(access), expiresAt: new Date(Date.now() + ACCESS_MS) },
    { userId, kind: "refresh", name, familyId, prefix: refresh.slice(0, 8), tokenHash: sha256(refresh), expiresAt: new Date(Date.now() + REFRESH_MS) },
  ] });
  return { accessToken: access, refreshToken: refresh, expiresIn: ACCESS_MS / 1000 };
}
export const revokeFamily = (familyId: string) => prisma.apiToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });

/** Refresh tokens work once. Presenting a used one means it was copied, so the whole session is revoked. */
export async function rotate(refresh: string) {
  const token = await prisma.apiToken.findUnique({ where: { tokenHash: sha256(refresh) }, include: { user: true } });
  const invalid = new ApiError(401, "Your session has ended. Please sign in again.", "unauthorized");
  if (!token || token.kind !== "refresh" || !token.familyId || !token.expiresAt || token.expiresAt < new Date() || token.user.suspendedAt) throw invalid;
  const { count } = await prisma.apiToken.updateMany({ where: { id: token.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!count) {
    await revokeFamily(token.familyId);
    await audit({ userId: token.userId, category: "security", action: "refresh_token.reused" });
    throw invalid;
  }
  return issueTokens(token.userId, token.name ?? undefined, token.familyId);
}

export async function createOneTimeToken(purpose: "verify" | "reset", email: string, ttlMs: number) {
  const token = randomToken();
  await prisma.verificationToken.deleteMany({ where: { identifier: `${purpose}:${email}` } });
  await prisma.verificationToken.create({ data: { identifier: `${purpose}:${email}`, token: sha256(token), expires: new Date(Date.now() + ttlMs) } });
  return token;
}
export async function consumeOneTimeToken(purpose: "verify" | "reset", token: string) {
  const row = await prisma.verificationToken.findUnique({ where: { token: sha256(token) } });
  if (!row?.identifier.startsWith(`${purpose}:`)) throw new ApiError(400, "This link is not valid. Request a new one.", "invalid_token");
  const { count } = await prisma.verificationToken.deleteMany({ where: { token: row.token } });
  if (!count || row.expires < new Date()) throw new ApiError(400, "This link has expired. Request a new one.", "invalid_token");
  return row.identifier.slice(purpose.length + 1);
}
