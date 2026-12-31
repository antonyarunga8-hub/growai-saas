import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((res, rej) => scrypt(password.normalize("NFKC"), salt, 32, SCRYPT, (e, k) => (e ? rej(e) : res(k))));

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function safeEqual(a: string, b: string) {
  return timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await derive(password, salt)).toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined) {
  // Derive a key even when there is no hash, so response time does not reveal which emails exist.
  const [, salt, hash] = (stored ?? "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$").split("$");
  const key = await derive(password, Buffer.from(salt, "base64"));
  const expected = Buffer.from(hash ?? "", "base64");
  return expected.length === key.length && timingSafeEqual(key, expected);
}

function encryptionKey() {
  const key = Buffer.from(process.env.ENCRYPTION_KEY ?? "", "base64");
  if (key.length !== 32) throw new Error("ENCRYPTION_KEY must be 32 bytes, base64 encoded (openssl rand -base64 32)");
  return key;
}

/** A key for one other purpose, which reveals nothing about ENCRYPTION_KEY. */
export const deriveKey = (purpose: string) => createHmac("sha256", encryptionKey()).update(purpose).digest();

/** AES-256-GCM. `context` is authenticated, so a ciphertext cannot be moved to another record. */
export function encrypt(plain: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv).setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), body].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function decrypt(value: string, context: string) {
  const [version, iv, tag, body] = value.split(".");
  if (version !== "v1") throw new Error("Unknown ciphertext version");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"))
    .setAAD(Buffer.from(context))
    .setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

const secret = () => {
  if (!process.env.NEXTAUTH_SECRET) throw new Error("NEXTAUTH_SECRET is required");
  return process.env.NEXTAUTH_SECRET;
};
export const hmac = (value: string) => createHmac("sha256", secret()).update(value).digest("base64url");

/** Short-lived signed payloads, used for OAuth state. */
export function sign(payload: object, ttlSeconds: number) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlSeconds * 1000 })).toString("base64url");
  return `${body}.${hmac(body)}`;
}
export function unsign<T>(token: string | null | undefined): T | null {
  const [body, mac] = (token ?? "").split(".");
  if (!body || !mac || !safeEqual(mac, hmac(body))) return null;
  const data = JSON.parse(Buffer.from(body, "base64url").toString());
  return data.exp > Date.now() ? data : null;
}
