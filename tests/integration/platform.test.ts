import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { HANDLERS } from "@/lib/jobs/handlers";
import * as records from "@/app/api/v1/r/[resource]/route";
import * as record from "@/app/api/v1/r/[resource]/[id]/route";
import * as content from "@/app/api/v1/content/[id]/route";
import * as posts from "@/app/api/v1/posts/route";
import * as post from "@/app/api/v1/posts/[id]/route";
import * as members from "@/app/api/v1/members/route";
import * as member from "@/app/api/v1/members/[id]/route";
import * as accept from "@/app/api/v1/invitations/accept/route";
import * as keys from "@/app/api/v1/api-keys/route";
import * as meRoute from "@/app/api/v1/me/route";
import * as exportRoute from "@/app/api/v1/me/export/route";
import * as media from "@/app/api/v1/media/route";
import * as mediaParts from "@/app/api/v1/media/parts/route";
import * as mediaItem from "@/app/api/v1/media/[id]/route";
import * as publicMedia from "@/app/m/[key]/route";
import * as bio from "@/app/api/v1/bio/route";
import * as publicPage from "@/app/api/v1/public/[surface]/[slug]/route";
import * as go from "@/app/go/[code]/route";
import * as analytics from "@/app/api/v1/analytics/route";
import * as reports from "@/app/api/v1/reports/route";
import * as report from "@/app/api/v1/reports/[id]/route";
import * as inbox from "@/app/api/v1/inbox/[id]/route";
import * as adminUsers from "@/app/api/v1/admin/users/route";
import * as adminOverview from "@/app/api/v1/admin/overview/route";
import * as adminOps from "@/app/api/v1/admin/operations/route";
import * as adminAudit from "@/app/api/v1/admin/audit/route";
import * as academy from "@/app/api/v1/academy/route";
import * as support from "@/app/api/v1/support/route";
import * as competitors from "@/app/api/v1/competitors/route";
import * as schema from "@/app/api/v1/schema/route";
import * as agency from "@/app/api/v1/agency/route";
import * as social from "@/app/api/v1/social/route";
import * as notifications from "@/app/api/v1/notifications/route";
import { RESOURCES } from "@/lib/resources/definitions";
import { call, inHours, join, makeUser, type Actor } from "../helpers";

let a: Actor, b: Actor;
beforeAll(async () => { a = await makeUser("AGENCY"); b = await makeUser("PRO"); });
const create = (as: { token: string; ws?: string }, resource: string, body: object) => call(records.POST, "POST", { as, params: { resource }, body });

describe("tenant isolation", () => {
  it("hides every resource type from other workspaces", async () => {
    const plan = (await create(a, "quarters", { name: "Q", startsAt: "2027-01-04" })).data.id;
    const minimal: Record<string, object> = {
      contacts: { name: "C" }, companies: { name: "Co" }, deals: { title: "D" }, activities: { body: "note" }, tasks: { title: "T" }, segments: { name: "S" }, campaigns: { name: "Camp" }, deliverables: { title: "Del" }, "support-requests": { subject: "Help" },
      products: { name: "P" }, orders: {}, affiliates: { name: "Aff", destinationUrl: "https://example.test" }, content: { title: "Con" }, knowledge: { title: "K", body: "x" }, templates: { name: "Tem", body: "x" }, "landing-pages": { headline: "L", slug: `iso-${a.workspace.id.slice(-8)}` },
      objectives: { title: "O", metric: "leads", target: 5, startsAt: "2026-01-01", endsAt: "2027-01-01" }, competitors: { name: "R", handle: "@r" },
      quarters: { name: "Q2", startsAt: "2027-04-05" }, pillars: { name: "P", quarterId: plan }, channels: { platform: "X", quarterId: plan }, briefs: { title: "B", plannedFor: "2027-01-05" },
    };
    expect(Object.keys(minimal).sort()).toEqual(Object.keys(RESOURCES).sort());
    for (const [resource, body] of Object.entries(minimal)) {
      const made = await create(a, resource, body);
      expect(made.status, `${resource}: ${JSON.stringify(made.data)}`).toBe(200);
      const params = { resource, id: made.data.id };
      expect((await call(record.GET, "GET", { as: a, params })).status, resource).toBe(200);
      expect((await call(record.GET, "GET", { as: b, params })).status, resource).toBe(404);
      expect((await call(record.PATCH, "PATCH", { as: b, params, body: {} })).status, resource).toBe(404);
      expect((await call(record.DELETE, "DELETE", { as: b, params })).status, resource).toBe(404);
      expect((await call(records.GET, "GET", { as: b, params: { resource } })).data.total, resource).toBe(0);
    }
  });
  it("refuses to relate records across workspaces", async () => {
    const mine = (await create(a, "contacts", { name: "Private" })).data.id;
    expect((await create(b, "deals", { title: "Theft", contactId: mine })).data.code).toBe("invalid_relation");
  });
  it("refuses a workspace header for a workspace you are not in", async () => {
    expect((await call(records.GET, "GET", { as: b, ws: a.workspace.id, params: { resource: "contacts" } })).status).toBe(403);
  });
  it("requires sign-in", async () => {
    expect((await call(records.GET, "GET", { params: { resource: "contacts" } })).status).toBe(401);
    expect((await call(records.GET, "GET", { as: { token: "nope" }, params: { resource: "contacts" } })).status).toBe(401);
  });
  it("blocks cross-site cookie writes", async () => {
    expect((await call(records.POST, "POST", { params: { resource: "contacts" }, body: { name: "x" }, headers: { origin: "https://evil.example" } })).status).toBe(403);
  });
  it("keeps private reports, messages and media apart", async () => {
    const r = await call(reports.POST, "POST", { as: a, body: { type: "weekly" } });
    expect((await call(report.GET, "GET", { as: b, params: { id: r.data.id } })).status).toBe(404);
    const c = await prisma.conversation.create({ data: { workspaceId: a.workspace.id, platform: "Instagram", externalId: "t1", participant: "fan", lastMessageAt: new Date() } });
    expect((await call(inbox.GET, "GET", { as: b, params: { id: c.id } })).status).toBe(404);
    expect((await call(inbox.PATCH, "PATCH", { as: a, params: { id: c.id }, body: { assigneeId: b.user.id } })).status).toBe(404);
    expect((await call(inbox.POST, "POST", { as: a, params: { id: c.id }, body: { action: "create_contact" } })).status).toBe(200);
    expect((await call(inbox.POST, "POST", { as: a, params: { id: c.id }, body: { action: "note", text: "call back" } })).data.direction).toBe("note");
  });
});

describe("roles", () => {
  it("limits viewers, editors and clients", async () => {
    const [viewer, editor, client] = [await join(a.workspace.id, "VIEWER"), await join(a.workspace.id, "EDITOR"), await join(a.workspace.id, "CLIENT")];
    expect((await call(records.GET, "GET", { as: viewer, params: { resource: "contacts" } })).status).toBe(200);
    expect((await create(viewer, "contacts", { name: "x" })).status).toBe(403);
    expect((await create(editor, "contacts", { name: "x" })).status).toBe(200);
    expect((await call(members.POST, "POST", { as: editor, body: { email: "x@example.test", role: "ADMIN" } })).status).toBe(403);
    expect((await call(records.GET, "GET", { as: client, params: { resource: "contacts" } })).status).toBe(403);
    expect((await call(analytics.GET, "GET", { as: client })).status).toBe(403);
    const draft = (await create(a, "content", { title: "Secret draft" })).data.id;
    expect((await call(content.GET, "GET", { as: client, params: { id: draft } })).status).toBe(404);
  });
  it("runs the approval workflow on the exact version reviewed", async () => {
    const [editor, client] = [await join(a.workspace.id, "EDITOR"), await join(a.workspace.id, "CLIENT")];
    const id = (await create(editor, "content", { title: "Launch", body: "v1" })).data.id;
    const act = (as: { token: string; ws?: string }, body: object) => call(content.POST, "POST", { as, params: { id }, body });
    expect((await act(editor, { action: "submit" })).data.status).toBe("in_review");
    expect((await act(editor, { action: "approve" })).status).toBe(403);
    expect((await act(client, { action: "approve", version: 1 })).data.status).toBe("approved");
    const edited = await call(record.PATCH, "PATCH", { as: editor, params: { resource: "content", id }, body: { body: "v2" } });
    expect(edited.data).toMatchObject({ status: "draft", version: 2 });
    await act(editor, { action: "submit" });
    expect((await act(client, { action: "approve", version: 1 })).status).toBe(409);
    expect((await act(editor, { action: "restore", version: 1 })).data).toMatchObject({ body: "v1", version: 3 });
  });
  it("invites, accepts once and only for the invited address", async () => {
    const guest = await makeUser("FREE");
    const inv = await call(members.POST, "POST", { as: a, body: { email: guest.user.email, role: "EDITOR" } });
    const token = new URL(inv.data.link).searchParams.get("token");
    expect((await call(accept.POST, "POST", { as: b, body: { token } })).data.code).toBe("wrong_account");
    expect((await call(accept.POST, "POST", { as: guest, body: { token } })).data.workspaceId).toBe(a.workspace.id);
    expect((await call(accept.POST, "POST", { as: guest, body: { token } })).status).toBe(400);
    const owner = await prisma.membership.findFirstOrThrow({ where: { workspaceId: a.workspace.id, role: "OWNER" } });
    expect((await call(member.DELETE, "DELETE", { as: a, params: { id: owner.id } })).status).toBe(400);
  });
  it("enforces seats", async () => {
    expect((await call(members.POST, "POST", { as: await makeUser("FREE"), body: { email: "seat@example.test", role: "EDITOR" } })).data.code).toBe("plan_limit");
  });
  it("binds API keys to one workspace and to data routes", async () => {
    const { key } = (await call(keys.POST, "POST", { as: a, body: { name: "CI" } })).data;
    expect((await call(records.GET, "GET", { as: { token: key }, params: { resource: "contacts" } })).status).toBe(200);
    expect((await call(records.GET, "GET", { as: { token: key }, ws: b.workspace.id, params: { resource: "contacts" } })).status).toBe(403);
    expect((await call(keys.GET, "GET", { as: { token: key } })).status).toBe(403);
    expect((await call(meRoute.DELETE, "DELETE", { as: { token: key }, body: { confirmEmail: a.user.email } })).status).toBe(403);
    expect((await call(keys.POST, "POST", { as: b, body: { name: "x" } })).status).toBe(402);
  });
});

describe("CRM", () => {
  it("shares one contact across modules and keeps its history", async () => {
    const contactId = (await create(b, "contacts", { name: "Lead", email: "LEAD@Example.test", stage: "lead" })).data.id;
    const deal = (await create(b, "deals", { title: "Retainer", valueCents: 50000, contactId })).data;
    const won = await call(record.PATCH, "PATCH", { as: b, params: { resource: "deals", id: deal.id }, body: { stage: "won" } });
    expect(won.data.closedAt).toBeTruthy();
    const c = (await call(record.GET, "GET", { as: b, params: { resource: "contacts", id: contactId } })).data;
    expect(c.record).toMatchObject({ stage: "customer", email: "lead@example.test" });
    expect(c.activities[0].body).toContain("moved from new to won");
    expect((await create(b, "contacts", { name: "Dup", email: "lead@example.test" })).status).toBe(409);
  });
  it("searches, filters and exports", async () => {
    await create(b, "contacts", { name: "=cmd()", stage: "customer" });
    const found = await call(records.GET, "GET", { as: b, params: { resource: "contacts" }, query: "?q=CMD&stage=customer" });
    expect(found.data.total).toBe(1);
    const csv = await call(records.GET, "GET", { as: b, params: { resource: "contacts" }, query: "?format=csv" });
    expect(csv.data).toContain("'=cmd()");
  });
  it("rejects bad input with a useful message", async () => {
    expect((await create(b, "contacts", { name: "x", stage: "bogus" })).status).toBe(400);
    expect((await create(b, "contacts", { name: "" })).data.error).toContain("Required");
    expect((await create(b, "constructor", {})).status).toBe(404);
    expect((await create(b, "campaigns", { name: "x", startsAt: "2026-02-01", endsAt: "2026-01-01" })).status).toBe(400);
  });
});

describe("posts", () => {
  const draft = { content: "Hello", platform: "X", scheduledAt: inHours(5).toISOString() };
  it("validates time, platform rules and accounts", async () => {
    expect((await call(posts.POST, "POST", { as: b, body: { ...draft, scheduledAt: inHours(-5).toISOString() } })).status).toBe(400);
    expect((await call(posts.POST, "POST", { as: b, body: { ...draft, content: "x".repeat(300) } })).data.code).toBe("invalid_post");
    expect((await call(posts.POST, "POST", { as: b, body: { ...draft, mode: "auto" } })).status).toBe(400);
  });
  it("routes through approval when the workspace asks for it", async () => {
    await prisma.workspace.update({ where: { id: a.workspace.id }, data: { requireApproval: true } });
    const editor = await join(a.workspace.id, "EDITOR");
    const p = (await call(posts.POST, "POST", { as: editor, body: draft })).data;
    expect(p.status).toBe("pending_approval");
    const act = (as: { token: string; ws?: string }, body: object) => call(post.POST, "POST", { as, params: { id: p.id }, body });
    expect((await act(editor, { action: "approve" })).status).toBe(403);
    expect((await act(a, { action: "approve" })).status).toBe(200);
    // Editing approved words sends them back for review.
    expect((await call(post.PATCH, "PATCH", { as: editor, params: { id: p.id }, body: { content: "Changed" } })).data).toMatchObject({ status: "pending_approval", approvedById: null });
  });
  it("records metrics for published posts only", async () => {
    const p = (await call(posts.POST, "POST", { as: b, body: draft })).data;
    const params = { id: p.id };
    expect((await call(post.POST, "POST", { as: b, params, body: { action: "metrics", likes: 5 } })).status).toBe(404);
    await call(post.POST, "POST", { as: b, params, body: { action: "mark_published" } });
    expect((await call(post.POST, "POST", { as: b, params, body: { action: "metrics", likes: 5 } })).status).toBe(200);
    expect((await call(analytics.GET, "GET", { as: b })).data.content).toMatchObject({ measuredPosts: 1, top: [{ engagements: 5, source: "manual" }] });
  });
  it("applies the free plan limit", async () => {
    const free = await makeUser("FREE");
    const results = [];
    for (let i = 0; i < 6; i++) results.push((await call(posts.POST, "POST", { as: free, body: draft })).status);
    expect(results).toEqual([200, 200, 200, 200, 200, 402]);
  });
});

describe("analytics and reports", () => {
  it("shows missing figures as null, never zero", async () => {
    const fresh = await makeUser();
    const { data } = await call(analytics.GET, "GET", { as: fresh });
    expect(data.platforms).toEqual([]);
    expect(data.funnel.clickRate).toBeNull();
    await call(analytics.POST, "POST", { as: fresh, body: { rows: [{ platform: "TikTok", date: inHours(-240).toISOString().slice(0, 10), followers: 100 }, { platform: "TikTok", date: new Date().toISOString().slice(0, 10), followers: 130 }] } });
    expect((await call(analytics.POST, "POST", { as: fresh, body: { rows: [{ platform: "TikTok", date: inHours(72).toISOString().slice(0, 10), followers: 1 }] } })).status).toBe(400);
    const row = (await call(analytics.GET, "GET", { as: fresh, query: "?days=60" })).data.platforms[0];
    expect(row).toMatchObject({ followers: 130, reach: null, sources: ["manual"] });
  });
  it("builds every report type and exports CSV", async () => {
    const campaignId = (await create(a, "campaigns", { name: "Spring" })).data.id;
    for (const type of ["weekly", "monthly", "content", "audience", "engagement", "monetization", "crm", "agency", "campaign"]) {
      const r = await call(reports.POST, "POST", { as: a, body: { type, ...(type === "campaign" && { campaignId }) } });
      expect(r.status, `${type} ${JSON.stringify(r.data)}`).toBe(200);
      expect((await call(report.GET, "GET", { as: a, params: { id: r.data.id }, query: "?format=csv" })).data).toContain("Metric,Value");
    }
    expect((await call(reports.POST, "POST", { as: b, body: { type: "agency" } })).status).toBe(402);
    expect((await call(agency.GET, "GET", { as: a })).data.items).toHaveLength(1);
  });
});

describe("public pages", () => {
  it("captures a lead with consent, and an order at the stored price", async () => {
    const username = `shop${b.workspace.id.slice(-6)}`;
    expect((await call(bio.PUT, "PUT", { as: b, body: { username, links: [{ title: "Bad", url: "javascript:alert(1)" }] } })).status).toBe(400);
    const saved = await call(bio.PUT, "PUT", { as: b, body: { username, leadCapture: true, links: [{ title: "Shop", url: "https://example.test" }] } });
    expect(saved.data.links).toHaveLength(1);
    const kept = await call(bio.PUT, "PUT", { as: b, body: { username, leadCapture: true, links: [{ id: saved.data.links[0].id, title: "Store", url: "https://example.test" }] } });
    expect(kept.data.links[0].id).toBe(saved.data.links[0].id);
    const send = (body: object, slug = username) => call(publicPage.POST, "POST", { params: { surface: "bio", slug }, body });
    await send({ type: "view" });
    await send({ type: "click", targetId: saved.data.links[0].id });
    expect((await send({ type: "lead", name: "Fan", email: "fan@example.test", consent: true })).status).toBe(200);
    const fan = await prisma.contact.findFirstOrThrow({ where: { workspaceId: b.workspace.id, email: "fan@example.test" } });
    expect(fan.consentAt).not.toBeNull();
    const productId = (await create(b, "products", { name: "Guide", priceCents: 1500, published: true })).data.id;
    expect((await send({ type: "order", productId, quantity: 2, name: "Fan", email: "fan@example.test", amountCents: 1 })).status).toBe(400);
    await send({ type: "order", productId, quantity: 2, name: "Fan", email: "fan@example.test" });
    expect((await prisma.order.findFirstOrThrow({ where: { productId } })).amountCents).toBe(3000);
    await send({ type: "lead", name: "Bot", email: "bot@example.test", website: "spam" });
    expect(await prisma.contact.count({ where: { email: "bot@example.test" } })).toBe(0);
    expect((await send({ type: "view" }, "missing")).status).toBe(404);
    expect((await call(bio.GET, "GET", { as: b })).data.last30Days).toMatchObject({ view: 1, click: 1, lead: 1, order: 1 });
  });
  it("counts affiliate clicks and redirects to the stored destination", async () => {
    const link = (await create(b, "affiliates", { name: "Pat", destinationUrl: "https://example.test/x?a=1" })).data;
    const { res } = await call(go.GET, "GET", { params: { code: link.code } });
    expect(res.headers.get("location")).toBe(`https://example.test/x?a=1&ref=${link.code}`);
    expect((await prisma.affiliateLink.findUniqueOrThrow({ where: { id: link.id } })).clicks).toBe(1);
  });
});

describe("media", () => {
  it("stores real images, refuses disguised files, and shares only on request", async () => {
    const form = (bytes: Buffer, name: string) => { const f = new FormData(); f.set("file", new File([new Uint8Array(bytes)], name, { type: "image/png" })); return f; };
    expect((await call(media.POST, "POST", { as: a, form: form(Buffer.from("<script>"), "x.png") })).status).toBe(415);
    const up = await call(media.POST, "POST", { as: a, form: form(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0]), "a.png") });
    expect(up.data).toMatchObject({ kind: "image", publicKey: null });
    expect(up.data.storageKey).toBeUndefined();
    const params = { id: up.data.id };
    expect((await call(mediaItem.GET, "GET", { as: b, params })).status).toBe(404);
    expect((await call(mediaItem.GET, "GET", { as: a, params })).res.headers.get("x-content-type-options")).toBe("nosniff");
    const key = (await call(mediaItem.PATCH, "PATCH", { as: a, params, body: { public: true } })).data.publicKey;
    expect((await call(publicMedia.GET, "GET", { params: { key } })).status).toBe(200);
    await call(mediaItem.PATCH, "PATCH", { as: a, params, body: { public: false } });
    expect((await call(publicMedia.GET, "GET", { params: { key } })).status).toBe(404);
    expect((await call(mediaItem.DELETE, "DELETE", { as: a, params })).status).toBe(200);
  });
});

describe("large uploads", () => {
  const PART = 4 * 1024 * 1024;
  const file = (size: number) => { const b = new Uint8Array(size).fill(7); b.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]); return b; };
  const send = (as: typeof a, uploadId: string, part: number, bytes: Uint8Array<ArrayBuffer>) => call(mediaParts.POST, "POST", { as, query: `?uploadId=${uploadId}&part=${part}`, form: bytes });
  const finish = (as: typeof a, uploadId: string, parts: number) => { const f = new FormData(); f.set("uploadId", uploadId); f.set("parts", String(parts)); f.set("name", "big.png"); return call(media.POST, "POST", { as, form: f }); };

  it("joins the parts into the original file", async () => {
    const id = crypto.randomUUID(), whole = file(PART + 1000);
    expect((await send(a, id, 0, whole.slice(0, PART))).status).toBe(200);
    expect((await finish(a, id, 2)).status).toBe(400); // second part missing
    expect((await send(a, id, 1, whole.slice(PART))).status).toBe(200);
    expect((await finish(b, id, 2)).status).toBe(400); // someone else's upload
    const done = await finish(a, id, 2);
    expect(done.data).toMatchObject({ name: "big.png", kind: "image", sizeBytes: PART + 1000 });
    const { res } = await call(mediaItem.GET, "GET", { as: a, params: { id: done.data.id } });
    expect(Buffer.from(await res.arrayBuffer()).equals(Buffer.from(whole))).toBe(true);
    expect((await finish(a, id, 2)).status).toBe(400); // parts are gone
  });
  it("refuses bad parts and disguised files, and clears abandoned uploads", async () => {
    const id = crypto.randomUUID();
    expect((await send(a, "../../x", 0, file(10))).status).toBe(400);
    expect((await send(a, id, -1, file(10))).status).toBe(400);
    expect((await send(a, id, 7, file(10))).status).toBe(413);
    expect((await send(a, id, 0, file(PART + 1))).status).toBe(413);
    expect((await send(a, id, 0, new Uint8Array(20))).status).toBe(200);
    expect((await finish(a, id, 1)).status).toBe(415);
    const job = await prisma.job.findFirstOrThrow({ where: { type: "clear_upload", dedupeKey: { contains: id } } });
    expect(job.runAt.getTime()).toBeGreaterThan(Date.now());
    await HANDLERS.clear_upload(job.payload as never, job);
    expect((await finish(a, id, 1)).status).toBe(400);
  });
});

describe("administration", () => {
  it("is closed to customers, partly open to support, and audited", async () => {
    const [staff, root] = [await makeUser("FREE"), await makeUser("FREE")];
    await prisma.user.update({ where: { id: staff.user.id }, data: { platformRole: "SUPPORT" } });
    await prisma.user.update({ where: { id: root.user.id }, data: { platformRole: "SUPER_ADMIN" } });
    for (const h of [adminUsers.GET, adminOverview.GET, adminOps.GET, adminAudit.GET]) expect((await call(h, "GET", { as: a })).status).toBe(403);
    expect((await call(adminUsers.GET, "GET", { as: staff })).status).toBe(200);
    expect((await call(adminAudit.GET, "GET", { as: staff })).status).toBe(403);
    const victim = await makeUser("FREE");
    const body = { id: victim.user.id, suspended: true, reason: "abuse report" };
    expect((await call(adminUsers.PATCH, "PATCH", { as: staff, body })).status).toBe(403);
    expect((await call(adminUsers.PATCH, "PATCH", { as: root, body })).status).toBe(200);
    expect((await call(meRoute.GET, "GET", { as: victim })).status).toBe(401);
    const o = await call(adminOverview.GET, "GET", { as: root });
    expect(o.status, JSON.stringify(o.data)).toBe(200);
    expect(o.data.users).toBeGreaterThan(3);
    expect((await call(adminAudit.GET, "GET", { as: root, query: "?category=admin" })).data.items[0].meta.reason).toBe("abuse report");
    expect((await call(adminOps.POST, "POST", { as: staff, body: { action: "flag", key: "registration", enabled: false } })).status).toBe(403);
    expect((await call(adminOps.POST, "POST", { as: root, body: { action: "announce", title: "Hi", body: "There", days: 1 } })).status).toBe(200);
    expect((await call(notifications.GET, "GET", { as: a })).data.announcements[0].title).toBe("Hi");
  });
  it("answers support tickets", async () => {
    const t = (await call(support.POST, "POST", { as: b, body: { subject: "Help", message: "Please" } })).data;
    expect((await call(support.POST, "POST", { as: a, body: { ticketId: t.id, message: "mine now" } })).status).toBe(404);
  });
});

describe("remaining modules", () => {
  it("respond with the shapes clients rely on", async () => {
    expect((await call(schema.GET, "GET", { as: a })).data).toMatchObject({ crm: expect.any(Array), tools: expect.any(Array) });
    expect((await call(social.GET, "GET", { as: a })).data.platforms).toHaveLength(8);
    expect(JSON.stringify((await call(social.GET, "GET", { as: a })).data)).not.toContain("SECRET");
    await call(academy.POST, "POST", { as: a, body: { lessonId: "audience" } });
    expect((await call(academy.GET, "GET", { as: a })).data).toMatchObject({ recommended: "metrics", progress: [{ lessonId: "audience" }] });
    const id = (await create(a, "competitors", { name: "Rival", platform: "YouTube", handle: "@rival" })).data.id;
    expect((await call(competitors.POST, "POST", { as: a, body: { action: "record", id, followers: 50 } })).status).toBe(200);
    expect((await call(competitors.POST, "POST", { as: a, body: { action: "sync", id } })).data.code).toBe("unsupported");
    expect((await call(competitors.GET, "GET", { as: a })).data.competitors.find((c: { id: string }) => c.id === id).latest.followers).toBe(50);
  });
});

describe("privacy", () => {
  it("exports without secrets, then erases the account and its workspace", async () => {
    const u = await makeUser();
    await create(u, "contacts", { name: "Gone" });
    const out = await call(exportRoute.GET, "GET", { as: u });
    expect(out.data.workspaces[0].contacts).toHaveLength(1);
    expect(JSON.stringify(out.data)).not.toMatch(/passwordHash|tokenHash|accessTokenEnc/);
    expect((await call(meRoute.DELETE, "DELETE", { as: u, body: { confirmEmail: "wrong" } })).status).toBe(400);
    expect((await call(meRoute.DELETE, "DELETE", { as: u, body: { confirmEmail: u.user.email } })).status).toBe(200);
    expect(await prisma.workspace.count({ where: { id: u.workspace.id } })).toBe(0);
    expect(await prisma.contact.count({ where: { workspaceId: u.workspace.id } })).toBe(0);
  });
});
