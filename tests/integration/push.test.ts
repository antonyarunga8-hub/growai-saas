import { createECDH, createPublicKey, randomBytes, verify } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { drain } from "@/lib/jobs/scheduler";
import { notifyUser } from "@/lib/notify";
import { isPushService } from "@/lib/push";
import * as push from "@/app/api/v1/me/push/route";
import * as me from "@/app/api/v1/me/route";
import { call, makeUser, type Actor } from "../helpers";

const browser = (name: string) => { const e = createECDH("prime256v1"); return { endpoint: `https://fcm.googleapis.com/fcm/send/${name}${Date.now()}`, keys: { p256dh: e.generateKeys().toString("base64url"), auth: randomBytes(16).toString("base64url") } }; };
const answer = (status: number) => { const f = vi.fn(async (_url: unknown, _init?: RequestInit) => new Response(null, { status })); vi.stubGlobal("fetch", f); return f; };
const mine = (a: Actor) => prisma.pushSubscription.count({ where: { userId: a.user.id } });
const alert = async (a: Actor, category: "crm" | "security" = "crm") => { await notifyUser(a.user.id, { category, title: "New lead", body: "Amina, amina@example.test", href: "/dashboard/crm" }); await drain("p"); };
beforeAll(async () => { await prisma.job.deleteMany(); });
afterEach(() => vi.unstubAllGlobals());

describe("browser alerts", () => {
  it("sends a signed, encrypted alert to the browser that asked, and only the title", async () => {
    const a = await makeUser(), s = browser("a"), f = answer(201);
    expect((await call(push.POST, "POST", { as: a, body: s })).status).toBe(200);
    await alert(a);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0], headers = init!.headers as Record<string, string>;
    expect(url).toBe(s.endpoint);
    expect(headers["Content-Encoding"]).toBe("aes128gcm");
    expect(Buffer.from(init!.body as Uint8Array).toString("latin1")).not.toContain("New lead");
    // The signature must match the key browsers are given, or every push service refuses it.
    const { publicKey } = (await call(push.GET, "GET", { as: a })).data, raw = Buffer.from(publicKey, "base64url");
    const [head, body, signature] = headers.Authorization.match(/t=([^,]+)/)![1].split(".");
    const key = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") } });
    expect(verify("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"))).toBe(true);
    expect(JSON.parse(Buffer.from(body, "base64url").toString()).aud).toBe("https://fcm.googleapis.com");
    const job = await prisma.job.findFirstOrThrow({ where: { type: "push" }, orderBy: { createdAt: "desc" } });
    expect(JSON.stringify(job.payload)).not.toContain("amina@example.test");
  });
  it("respects the choice for each subject, except security", async () => {
    const a = await makeUser(), f = answer(201);
    await call(push.POST, "POST", { as: a, body: browser("b") });
    expect((await call(me.PATCH, "PATCH", { as: a, body: { notificationPreferences: { crm: { push: false }, security: { push: false } } } })).status).toBe(200);
    await alert(a);
    expect(f).not.toHaveBeenCalled();
    await alert(a, "security");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("stops after a new password, a withdrawal, a suspension and sign-out", async () => {
    const a = await makeUser(), s = browser("c");
    const on = async () => { await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } }).then((u) => prisma.pushSubscription.upsert({ where: { endpoint: s.endpoint }, create: { endpoint: s.endpoint, ...s.keys, userId: a.user.id, sessionVersion: u.sessionVersion }, update: {} })); };
    let f = answer(201);
    await on(); await prisma.user.update({ where: { id: a.user.id }, data: { sessionVersion: { increment: 1 } } });
    await alert(a); expect(f).not.toHaveBeenCalled(); expect(await mine(a)).toBe(0);
    await on(); await prisma.user.update({ where: { id: a.user.id }, data: { suspendedAt: new Date() } });
    await alert(a); expect(f).not.toHaveBeenCalled(); expect(await mine(a)).toBe(0);
    await prisma.user.update({ where: { id: a.user.id }, data: { suspendedAt: null } });
    f = answer(410); await on(); await alert(a); expect(f).toHaveBeenCalledTimes(1); expect(await mine(a)).toBe(0);
    f = answer(503); await on(); await alert(a); expect(await mine(a)).toBe(1); // tried again later
    const b = await makeUser();
    await call(push.DELETE, "DELETE", { as: b, body: { endpoint: s.endpoint } }); expect(await mine(a)).toBe(1); // not somebody else's to end
  });
  it("moves a shared browser to whoever signed in last, and keeps at most ten", async () => {
    const a = await makeUser(), b = await makeUser(), s = browser("d");
    await call(push.POST, "POST", { as: a, body: s }); await call(push.POST, "POST", { as: b, body: s });
    expect([await mine(a), await mine(b)]).toEqual([0, 1]);
    for (let i = 0; i < 12; i++) await call(push.POST, "POST", { as: a, body: browser(`e${i}`) });
    expect(await mine(a)).toBe(10);
  });
  it("only ever calls the browsers' own services", async () => {
    for (const ok of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/x", "https://wns2-par02p.notify.windows.com/w/?token=x"]) expect(isPushService(ok), ok).toBe(true);
    for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/x", "https://fcm.googleapis.com.evil.test/x", "https://evilpush.apple.com/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "nonsense"]) expect(isPushService(bad), bad).toBe(false);
    const a = await makeUser();
    expect((await call(push.POST, "POST", { as: a, body: { ...browser("f"), endpoint: "https://internal.test/x" } })).status).toBe(400);
    expect(await mine(a)).toBe(0);
  });
});
