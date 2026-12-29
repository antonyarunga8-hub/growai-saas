import { z } from "zod";
import QRCode from "qrcode";
import { route } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { verifyPassword } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";
import { checkCode, checkSecondFactor, newRecoveryCodes, newSecret, otpauth, sealSecret } from "@/lib/mfa";

const password = z.string().max(200), code = z.string().trim().max(40);
export const GET = route({}, async ({ ctx }) => ({ enabled: Boolean(ctx.user.mfaEnabledAt), recoveryCodesLeft: ctx.user.mfaEnabledAt ? ctx.user.mfaRecovery.length : 0 }));
export const POST = route({ rate: [20, 900], body: z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("start"), password }), z.strictObject({ action: z.literal("confirm"), code }), z.strictObject({ action: z.literal("disable"), password, code }),
]) }, async ({ ctx: { user }, body }) => {
  if (!user.passwordHash) throw new ApiError(400, "You sign in with Google, so use Google's own two-step verification", "invalid");
  if (body.action !== "confirm" && !(await verifyPassword(body.password, user.passwordHash))) throw new ApiError(400, "Your password is not correct", "invalid");
  if (body.action === "disable") {
    if (!user.mfaEnabledAt || !(await checkSecondFactor(user, body.code))) throw new ApiError(400, "That code is not correct", "invalid");
    await prisma.user.update({ where: { id: user.id }, data: { mfaEnabledAt: null, mfaSecretEnc: null, mfaLastStep: null, mfaRecovery: [] } });
    await audit({ userId: user.id, category: "security", action: "mfa.disabled" });
    await notifyUser(user.id, { category: "security", title: "Two-step sign-in was turned off", body: "If this was not you, change your password now." });
    return { enabled: false };
  }
  if (user.mfaEnabledAt) throw new ApiError(409, "Two-step sign-in is already on", "conflict");
  if (body.action === "start") {
    const secret = newSecret(), uri = otpauth(secret, user.email ?? user.id);
    await prisma.user.update({ where: { id: user.id }, data: { mfaSecretEnc: sealSecret(user.id, secret), mfaLastStep: null } });
    return { secret, uri, qr: await QRCode.toDataURL(uri, { margin: 2, width: 220 }) };
  }
  if (!(await checkCode(user, body.code))) throw new ApiError(400, "That code is not correct. Check that your phone's clock is right.", "invalid");
  const { codes, hashes } = newRecoveryCodes();
  await prisma.user.update({ where: { id: user.id }, data: { mfaEnabledAt: new Date(), mfaRecovery: hashes } });
  await audit({ userId: user.id, category: "security", action: "mfa.enabled" });
  await notifyUser(user.id, { category: "security", title: "Two-step sign-in is on", body: "Password sign-in now needs a code from your authenticator app." });
  return { enabled: true, recoveryCodes: codes };
});
