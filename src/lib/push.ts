import { createECDH } from "node:crypto";
import webpush from "web-push";
import { prisma } from "./prisma";
import { deriveKey } from "./crypto";
import { appUrl } from "./email";
import { ApiError } from "./errors";
import { PermanentError } from "./jobs/queue";

/**
 * Alerts through the browser's own push service. No account is needed there: the server proves it is the same
 * sender with a key pair, which is derived from ENCRYPTION_KEY so there is nothing extra to set up or lose.
 */
function keys() {
  const ecdh = createECDH("prime256v1");
  const privateKey = deriveKey("browser-alerts-v1");
  ecdh.setPrivateKey(privateKey);
  return { publicKey: ecdh.getPublicKey().toString("base64url"), privateKey: privateKey.toString("base64url") };
}
export const pushPublicKey = () => keys().publicKey;

/** The address comes from the visitor and the server calls it, so only the browsers' own services are allowed. */
const SERVICES = [/^fcm\.googleapis\.com$/, /^[\w-]+\.push\.services\.mozilla\.com$/, /^([\w-]+\.)?push\.apple\.com$/, /^[\w.-]+\.notify\.windows\.com$/];
export function isPushService(endpoint: string) {
  if (!URL.canParse(endpoint)) return false;
  const u = new URL(endpoint);
  return u.protocol === "https:" && !u.port && !u.username && !u.password && SERVICES.some((s) => s.test(u.hostname));
}

const MAX_BROWSERS = 10;
export async function savePushSubscription(user: { id: string; sessionVersion: number }, s: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  if (!isPushService(s.endpoint)) throw new ApiError(400, "This browser's alert service is not supported", "invalid");
  const data = { userId: user.id, p256dh: s.keys.p256dh, auth: s.keys.auth, sessionVersion: user.sessionVersion };
  // One browser belongs to whoever signed in on it last.
  await prisma.pushSubscription.upsert({ where: { endpoint: s.endpoint }, create: { endpoint: s.endpoint, ...data }, update: data });
  const old = await prisma.pushSubscription.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, skip: MAX_BROWSERS, select: { id: true } });
  if (old.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
}

export interface PushJob { subscriptionId: string; title: string; href?: string }
/** Sends the title only: details stay in the app, because these appear on locked screens. */
export async function sendPush({ subscriptionId, title, href }: PushJob) {
  const s = await prisma.pushSubscription.findUnique({ where: { id: subscriptionId }, include: { user: { select: { suspendedAt: true, sessionVersion: true } } } });
  if (!s) return;
  const forget = () => prisma.pushSubscription.deleteMany({ where: { id: s.id } });
  // Signing out everywhere, for example with a new password, also ends the alerts.
  if (s.user.suspendedAt || s.user.sessionVersion !== s.sessionVersion) { await forget(); return; }
  const request = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: title.slice(0, 200), href }), { TTL: 86_400, vapidDetails: { subject: appUrl().startsWith("https:") ? appUrl() : "https://localhost.invalid", ...keys() } });
  const res = await fetch(request.endpoint, { method: "POST", headers: Object.fromEntries(Object.entries(request.headers).map(([k, v]) => [k, String(v)])), body: new Uint8Array(request.body), redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (res.ok) return;
  if ([401, 403, 404, 410].includes(res.status)) { await forget(); return; } // the browser withdrew it, or it belongs to an older key
  if (res.status === 429 || res.status >= 500) throw new Error(`The browser's alert service answered ${res.status}`);
  throw new PermanentError(`The browser's alert service refused the alert (${res.status})`);
}
