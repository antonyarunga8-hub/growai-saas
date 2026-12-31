import { createHmac } from "node:crypto";
import { lookup } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { prisma } from "./prisma";
import { decrypt } from "./crypto";
import { PermanentError } from "./jobs/queue";

/** Addresses that are not on the public internet: a webhook must never reach our own network or a cloud metadata service. */
// Two lists: Node matches every IPv4 address against the "::ffff:" range, so one shared list would block them all.
const blocked4 = new BlockList(), blocked6 = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) blocked4.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 96], ["::ffff:0:0", 96], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64], ["2001::", 32], ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) blocked6.addSubnet(net, bits, "ipv6");
export const isPublicAddress = (ip: string) => isIP(ip) === 4 ? !blocked4.check(ip, "ipv4") : isIP(ip) === 6 && !blocked6.check(ip, "ipv6");
const bare = (host: string) => host.replace(/^\[|\]$/g, "");

/** Checked at connection time on the address actually used, so changing DNS after validation does not help. */
const publicLookup: LookupFunction = (host, options, done) => lookup(host, { ...options, all: true }, (error, found) => {
  if (error) return done(error, "", 0);
  if (!found.length || found.some((a) => !isPublicAddress(a.address))) return done(new PermanentError("That address is not on the public internet"), "", 0);
  if (options.all) return done(null, found as never);
  done(null, found[0].address, found[0].family);
});

/** https only, public addresses only, no redirects, and no custom ports below 1024 other than 443. */
export function webhookUrlProblem(value: string) {
  if (!URL.canParse(value)) return "Enter a full https address";
  const u = new URL(value);
  if (u.protocol !== "https:") return "The address must start with https://";
  if (u.username || u.password) return "Leave user names and passwords out of the address";
  if (u.port && Number(u.port) < 1024) return "That port is not allowed";
  const host = bare(u.hostname);
  if (isIP(host) ? !isPublicAddress(host) : !host.includes(".") || /\.(local|internal|localhost)$/i.test(host)) return "That address is not on the public internet";
  return null;
}
export const signature = (secret: string, at: number, body: string) => `t=${at},v1=${createHmac("sha256", secret).update(`${at}.${body}`).digest("hex")}`;

function post(url: string, body: string, headers: Record<string, string>) {
  return new Promise<number>((resolve, reject) => {
    const req = request(url, { method: "POST", lookup: publicLookup, headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body), "User-Agent": "GrowAI-Webhooks/1", ...headers }, signal: AbortSignal.timeout(10_000) }, (res) => { res.destroy(); resolve(res.statusCode ?? 0); });
    req.on("error", reject);
    req.end(body);
  });
}
export const transport = { post };

export async function deliver(workspaceId: string, endpointId: string, message: { id: string; event: string; data: unknown }) {
  const e = await prisma.webhookEndpoint.findFirst({ where: { id: endpointId, workspaceId, direction: "out" } });
  if (!e?.url || !e.secretEnc) throw new PermanentError("The webhook was removed. Choose another one.");
  if (!e.enabled) return "Skipped: the webhook is off";
  const problem = webhookUrlProblem(e.url);
  if (problem) throw new PermanentError(problem);
  const at = Math.floor(Date.now() / 1000), body = JSON.stringify({ ...message, sentAt: new Date(at * 1000).toISOString() });
  let status: number | null = null, error: string | null = null;
  try { status = await transport.post(e.url, body, { "X-GrowAI-Event": message.event, "X-GrowAI-Delivery": message.id, "X-GrowAI-Signature": signature(decrypt(e.secretEnc, `webhook:${e.id}`), at, body) }); }
  catch (x) { error = x instanceof PermanentError ? x.message : (x as Error).name === "TimeoutError" ? "No answer within 10 seconds" : "Could not connect"; }
  const ok = status !== null && status >= 200 && status < 300;
  if (!ok) error ??= status! >= 300 && status! < 400 ? `Answered ${status}: redirects are not followed` : `Answered ${status}`;
  await prisma.webhookDelivery.create({ data: { workspaceId, endpointId, ok, status, error } });
  await prisma.webhookEndpoint.update({ where: { id: e.id }, data: { lastUsedAt: new Date() } });
  if (ok) return `Delivered to ${e.name}`;
  // Another try can fix a server or network problem, not a refusal.
  throw status !== null && status < 500 && ![408, 429].includes(status) ? new PermanentError(error!) : new Error(error!);
}
