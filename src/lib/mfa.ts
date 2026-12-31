import { createHmac, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { prisma } from "./prisma";
import { decrypt, encrypt, safeEqual, sha256 } from "./crypto";

/** Time-based one-time codes (RFC 6238: SHA-1, 6 digits, 30 seconds), as every authenticator app expects. */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP = 30_000;
export function base32(bytes: Buffer) {
  const bits = [...bytes].map((b) => b.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{1,5}/g) ?? []).map((c) => ALPHABET[parseInt(c.padEnd(5, "0"), 2)]).join("");
}
export function unbase32(text: string) {
  const bits = [...text].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}
export function totp(secret: string, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", unbase32(secret)).update(counter).digest(), at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
export const newSecret = () => base32(randomBytes(20));
export const sealSecret = (userId: string, secret: string) => encrypt(secret, `mfa:${userId}`);
export const otpauth = (secret: string, email: string) => `otpauth://totp/GrowAI:${encodeURIComponent(email)}?secret=${secret}&issuer=GrowAI`;

/** Accepts a code once, from the current half minute or one either side, to allow for clocks that differ. */
export async function checkCode(user: Pick<User, "id" | "mfaSecretEnc">, code: string) {
  if (!user.mfaSecretEnc || !/^\d{6}$/.test(code)) return false;
  let secret: string;
  // After ENCRYPTION_KEY changes, old secrets cannot be read. Recovery codes still work, so refuse the code instead of failing.
  try { secret = decrypt(user.mfaSecretEnc, `mfa:${user.id}`); } catch { console.error(JSON.stringify({ level: "error", scope: "mfa", message: "A sign-in secret could not be decrypted. Was ENCRYPTION_KEY changed?" })); return false; }
  const now = Math.floor(Date.now() / STEP);
  for (const step of [now, now - 1, now + 1]) if (safeEqual(totp(secret, step), code)) {
    return (await prisma.user.updateMany({ where: { id: user.id, OR: [{ mfaLastStep: null }, { mfaLastStep: { lt: step } }] }, data: { mfaLastStep: step } })).count === 1;
  }
  return false;
}
const normal = (code: string) => code.replace(/[\s-]/g, "").toUpperCase();
export function newRecoveryCodes() {
  const codes = Array.from({ length: 10 }, () => base32(randomBytes(10)).replace(/(.{8})/, "$1-"));
  return { codes, hashes: codes.map((c) => sha256(normal(c))) };
}
/** An authenticator code, or a recovery code, which is then used up. */
export async function checkSecondFactor(user: Pick<User, "id" | "mfaSecretEnc">, input: string) {
  const code = normal(input);
  if (/^\d{6}$/.test(code)) return checkCode(user, code);
  const hash = sha256(code);
  return (await prisma.$executeRaw`UPDATE "User" SET "mfaRecovery" = array_remove("mfaRecovery", ${hash}) WHERE "id" = ${user.id} AND ${hash} = ANY("mfaRecovery")`) === 1;
}
