import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/crypto";
import { authenticate } from "@/lib/auth";
import { publishPost } from "@/lib/publishing";
import { emitEvent } from "@/lib/automation/events";
import { executeRun } from "@/lib/automation/runner";
import { weekOf } from "@/lib/quarter";
import { runAi } from "@/lib/ai/gateway";
import { checkCode } from "@/lib/mfa";
import { PLAN_LIMITS } from "@/lib/plans";
import { z } from "zod";
import { fillPlaceholders, placeholders } from "@/lib/placeholders";
import * as contactImport from "@/app/api/v1/crm/import/route";
import * as me from "@/app/api/v1/me/route";
import * as posts from "@/app/api/v1/posts/route";
import * as post from "@/app/api/v1/posts/[id]/route";
import * as member from "@/app/api/v1/members/[id]/route";
import * as runs from "@/app/api/v1/workflow-runs/[id]/route";
import * as records from "@/app/api/v1/r/[resource]/route";
import * as record from "@/app/api/v1/r/[resource]/[id]/route";
import * as operations from "@/app/api/v1/admin/operations/route";
import * as parts from "@/app/api/v1/media/parts/route";
import * as media from "@/app/api/v1/media/route";
import * as shared from "@/app/m/[key]/route";
import * as go from "@/app/go/[code]/route";
import * as publicPage from "@/app/api/v1/public/[surface]/[slug]/route";
import * as reset from "@/app/api/v1/auth/reset/route";
import { sha256 } from "@/lib/crypto";
import { putFile } from "@/lib/storage";
import { inTurn } from "@/lib/uploads";
import { call, inHours, join, makeUser } from "../helpers";

const actions = [{ type: "create_task", title: "Say hello", dueInDays: 1 }];
const hour = 3_600_000;

describe("deleting an account", () => {
  it("keeps what the person made in somebody else's workspace", async () => {
    const owner = await makeUser(), helper = await join(owner.workspace.id, "EDITOR");
    const p = (await call(posts.POST, "POST", { as: helper, body: { content: "Team post", platform: "LinkedIn", scheduledAt: inHours(5) } })).data;
    const g = await prisma.generation.create({ data: { workspaceId: owner.workspace.id, userId: helper.user.id, tool: "ideas", title: "Ideas", input: {}, output: {} } });
    const bio = await prisma.bioPage.create({ data: { username: `keep-${helper.user.id}`, userId: helper.user.id, workspaceId: owner.workspace.id } });
    expect((await call(me.DELETE, "DELETE", { as: helper, body: { confirmEmail: helper.user.email } })).status).toBe(200);
    for (const row of [await prisma.scheduledPost.findUnique({ where: { id: p.id } }), await prisma.generation.findUnique({ where: { id: g.id } }), await prisma.bioPage.findUnique({ where: { id: bio.id } })]) expect(row?.userId).toBe(owner.user.id);
    expect(await prisma.workspace.count({ where: { id: helper.workspace.id } })).toBe(0);
  });
  it("needs the password when there is one", async () => {
    const u = await makeUser();
    await prisma.user.update({ where: { id: u.user.id }, data: { passwordHash: await hashPassword("correct-horse-battery") } });
    const remove = (password?: string) => call(me.DELETE, "DELETE", { as: u, body: { confirmEmail: u.user.email, password } });
    expect((await remove()).data.code).toBe("password_required");
    expect((await remove("wrong")).status).toBe(400);
    expect((await remove("correct-horse-battery")).status).toBe(200);
  });
});

describe("signing in", () => {
  it("does not let a stranger lock the owner out", async () => {
    const u = await makeUser();
    await prisma.user.update({ where: { id: u.user.id }, data: { passwordHash: await hashPassword("correct-horse-battery") } });
    for (let i = 0; i < 10; i++) expect(await authenticate(u.user.email!, "guess", "web", undefined, "203.0.113.50")).toBeNull();
    await expect(authenticate(u.user.email!, "guess", "web", undefined, "203.0.113.50")).rejects.toMatchObject({ status: 429 });
    expect((await authenticate(u.user.email!, "correct-horse-battery", "web", undefined, "203.0.113.51"))?.id).toBe(u.user.id);
  });
  it("refuses a code it can no longer check instead of failing", async () => {
    expect(await checkCode({ id: "x", mfaSecretEnc: "v1.unreadable.after.a.key.change" }, "123456")).toBe(false);
  });
});

describe("request size", () => {
  it("counts what arrives when no length is given", async () => {
    const u = await makeUser();
    const big = await call(parts.POST, "POST", { as: u, query: "?uploadId=0123456789abcdef0123456789abcdef&part=0", form: new Uint8Array(5 * 1048576) });
    expect([big.status, big.data.code]).toEqual([413, "too_large"]);
    expect((await call(records.POST, "POST", { as: u, params: { resource: "contacts" }, body: { name: "x".repeat(3 * 1048576) } })).status).toBe(413);
  });
});

describe("publishing", () => {
  const recurring = async () => {
    const owner = await makeUser(), editor = await join(owner.workspace.id, "EDITOR");
    await prisma.workspace.update({ where: { id: owner.workspace.id }, data: { requireApproval: true } });
    const p = (await call(posts.POST, "POST", { as: editor, body: { content: "Every week", platform: "LinkedIn", scheduledAt: inHours(5), recurrence: "weekly" } })).data;
    expect(p.status).toBe("pending_approval");
    return { owner, editor, p };
  };
  it("keeps a series, still unapproved, when one waiting post is skipped", async () => {
    const { owner, editor, p } = await recurring();
    expect((await call(post.DELETE, "DELETE", { as: editor, params: { id: p.id } })).status).toBe(200);
    expect(await prisma.scheduledPost.findMany({ where: { workspaceId: owner.workspace.id }, select: { status: true, recurrence: true } })).toEqual([{ status: "pending_approval", recurrence: "weekly" }]);
  });
  it("does not send a late approval out at once", async () => {
    const { owner, p } = await recurring();
    await prisma.scheduledPost.update({ where: { id: p.id }, data: { scheduledAt: inHours(-3) } });
    expect((await call(post.POST, "POST", { as: owner, params: { id: p.id }, body: { action: "approve" } })).status).toBe(409);
    expect((await prisma.scheduledPost.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("pending_approval");
  });
  it("tells automations about a post published by hand, and marks its content", async () => {
    const u = await makeUser();
    const w = await prisma.workflow.create({ data: { workspaceId: u.workspace.id, name: "After posting", trigger: "post.published", conditions: [], actions, enabled: true } });
    const c = await prisma.contentItem.create({ data: { workspaceId: u.workspace.id, title: "T", body: "B", status: "approved" } });
    const p = (await call(posts.POST, "POST", { as: u, body: { content: "By hand", platform: "LinkedIn", scheduledAt: inHours(5), contentItemId: c.id } })).data;
    expect((await call(post.POST, "POST", { as: u, params: { id: p.id }, body: { action: "mark_published" } })).status).toBe(200);
    expect(await prisma.workflowRun.count({ where: { workflowId: w.id } })).toBe(1);
    expect((await prisma.contentItem.findUniqueOrThrow({ where: { id: c.id } })).status).toBe("published");
  });
  it("sends nothing from a suspended workspace", async () => {
    const u = await makeUser();
    const p = (await call(posts.POST, "POST", { as: u, body: { content: "Held", platform: "LinkedIn", scheduledAt: inHours(5) } })).data;
    await prisma.user.update({ where: { id: u.user.id }, data: { suspendedAt: new Date() } });
    await prisma.scheduledPost.update({ where: { id: p.id }, data: { scheduledAt: inHours(-0.01) } });
    await publishPost(p.id, true);
    expect(await prisma.scheduledPost.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ status: "failed", lastError: expect.stringContaining("suspended") });
  });
  it("refuses an image whose rights end before the post goes out", async () => {
    const u = await makeUser(), key = `rights${u.user.id}`;
    await prisma.mediaAsset.create({ data: { workspaceId: u.workspace.id, name: "photo.jpg", kind: "image", mimeType: "image/jpeg", sizeBytes: 1, storageKey: key, publicKey: key, licenseExpiresAt: inHours(24) } });
    const send = (h: number) => call(posts.POST, "POST", { as: u, body: { content: "Photo", platform: "LinkedIn", scheduledAt: inHours(h), mediaUrl: `http://localhost:3000/m/${key}` } });
    expect((await send(48)).data.code).toBe("rights_expired");
    expect((await send(2)).status).toBe(200);
  });
});

describe("automations", () => {
  const waiting = async () => {
    const owner = await makeUser();
    const w = await prisma.workflow.create({ data: { workspaceId: owner.workspace.id, name: "Greet", trigger: "lead.created", conditions: [], actions: [{ type: "email_team", subject: "Hi", body: "New lead" }], enabled: true, requireApproval: true } });
    await emitEvent(owner.workspace.id, "lead.created", "k", { name: "Example" });
    return { owner, run: await prisma.workflowRun.findFirstOrThrow({ where: { workflowId: w.id } }) };
  };
  it("asks an owner to approve, and clients cannot", async () => {
    const { owner, run } = await waiting(), client = await join(owner.workspace.id, "CLIENT");
    expect(await prisma.notification.count({ where: { userId: owner.user.id, title: { contains: "Greet" } } })).toBe(1);
    const approve = (as: typeof client | typeof owner) => call(runs.POST, "POST", { as, params: { id: run.id }, body: { action: "approve" } });
    expect((await approve(client)).status).toBe(403);
    expect((await approve(owner)).status).toBe(200);
  });
  it("says that no email was sent when the server cannot send any", async () => {
    const { run } = await waiting();
    await prisma.workflowRun.update({ where: { id: run.id }, data: { status: "queued" } });
    await executeRun(run.id, true);
    expect(JSON.stringify((await prisma.workflowRun.findUniqueOrThrow({ where: { id: run.id } })).log)).toContain("no email service");
  });
  it("retries a dead job for real, and never republishes a post from the admin page", async () => {
    const { owner, run } = await waiting();
    await prisma.user.update({ where: { id: owner.user.id }, data: { platformRole: "SUPER_ADMIN" } });
    await prisma.workflowRun.update({ where: { id: run.id }, data: { status: "failed", finishedAt: new Date() } });
    const job = (type: string, payload: object) => prisma.job.create({ data: { type, payload, status: "dead", finishedAt: new Date() } });
    const retry = async (type: string, payload: object) => (await call(operations.POST, "POST", { as: owner, body: { action: "retry_job", id: (await job(type, payload)).id } })).status;
    expect(await retry("run_workflow", { runId: run.id })).toBe(200);
    expect((await prisma.workflowRun.findUniqueOrThrow({ where: { id: run.id } })).status).toBe("queued");
    expect(await retry("publish_post", { postId: "any" })).toBe(409);
  });
});

describe("workspace time", () => {
  it("counts plan weeks on the workspace's clock", () => {
    const q = { startsAt: new Date("2026-01-05T00:00:00Z") }, nine = (utc: string) => new Date(utc);
    // Nine on Monday morning in Auckland is still Sunday in UTC; Sunday evening in Honolulu is already Monday.
    expect(weekOf(q, nine("2026-01-11T20:00:00Z"), "Pacific/Auckland")).toBe(1);
    expect(weekOf(q, nine("2026-01-12T05:00:00Z"), "Pacific/Honolulu")).toBe(0);
  });
  it("puts a brief given only a date at nine in the morning there", async () => {
    const u = await makeUser();
    await prisma.workspace.update({ where: { id: u.workspace.id }, data: { timezone: "America/New_York" } });
    const make = (resource: string, body: object) => call(records.POST, "POST", { as: u, params: { resource }, body }).then((r) => { expect(r.status, JSON.stringify(r.data)).toBe(200); return r.data; });
    const quarterId = (await make("quarters", { name: "Q", startsAt: "2027-01-04" })).id;
    expect((await make("briefs", { title: "B", platform: "LinkedIn", quarterId, plannedFor: "2027-01-06" })).plannedFor).toBe("2027-01-06T14:00:00.000Z");
  });
});

it("shows campaign progress counted from records", async () => {
  const u = await makeUser();
  const c = (await call(records.POST, "POST", { as: u, params: { resource: "campaigns" }, body: { name: "C", kpiMetric: "leads", kpiTarget: 4, startsAt: new Date(Date.now() - 48 * hour).toISOString().slice(0, 10), endsAt: new Date(Date.now() + 48 * hour).toISOString().slice(0, 10) } })).data;
  await call(records.POST, "POST", { as: u, params: { resource: "contacts" }, body: { name: "One" } });
  expect((await call(record.GET, "GET", { as: u, params: { resource: "campaigns", id: c.id } })).data.progress).toMatchObject({ value: 1, percent: 25 });
});

it("lets a client leave", async () => {
  const owner = await makeUser(), client = await join(owner.workspace.id, "CLIENT");
  expect((await call(member.DELETE, "DELETE", { as: client, params: { id: "me" } })).status).toBe(200);
  expect(await prisma.membership.count({ where: { workspaceId: owner.workspace.id, userId: client.user.id } })).toBe(0);
});

describe("AI budget", () => {
  afterEach(() => { delete process.env.AI_DAILY_BUDGET_USD; delete process.env.OPENAI_MODEL; delete process.env.OPENAI_API_KEY; });
  it("does not spend when the budget cannot be measured", async () => {
    const u = await makeUser();
    Object.assign(process.env, { AI_DAILY_BUDGET_USD: "5", OPENAI_MODEL: "unknown-model", OPENAI_API_KEY: "test" });
    await expect(runAi({ user: u.user, workspace: u.workspace, limits: PLAN_LIMITS.PRO }, { feature: "x", quota: "ai", task: "t", input: {}, schema: z.object({ a: z.string() }) })).rejects.toMatchObject({ code: "budget" });
  });
});

describe("importing contacts", () => {
  const send = (as: Awaited<ReturnType<typeof makeUser>>, csv: string, dryRun = false) => call(contactImport.POST, "POST", { as, body: { csv, dryRun } });
  it("checks first, adds the good rows, names the bad ones and leaves known people alone", async () => {
    const u = await makeUser();
    await prisma.contact.create({ data: { workspaceId: u.workspace.id, name: "Known", email: "known@example.test", notes: "keep" } });
    const csv = '\uFEFFFull name;Email;Phone;Stage;Tags;Company;Shoe size\r\n"Ada ""A"" Lovelace";ADA@example.test;\'+254700;Customer;vip, press;New Co;38\r\nChanged;Known@example.test;;;;;\r\n;nobody@example.test;;;;;\r\nBad mail;not-an-address;;;;;\r\nAgain;ada@example.test;;;;;\r\n"Two\nlines";;;;;;\r\n';
    const checked = await send(u, csv, true);
    expect(checked.data).toMatchObject({ created: 2, existing: 2, failed: 2, ignored: ["Shoe size"], dryRun: true });
    expect(checked.data.errors.map((e: { row: number }) => e.row)).toEqual([4, 5]);
    expect(await prisma.contact.count({ where: { workspaceId: u.workspace.id } })).toBe(1);
    expect((await send(u, csv)).data.created).toBe(2);
    expect(await prisma.contact.findFirstOrThrow({ where: { workspaceId: u.workspace.id, email: "ada@example.test" } })).toMatchObject({ name: 'Ada "A" Lovelace', phone: "+254700", stage: "customer", tags: ["vip", "press"], source: "import", notes: "Company: New Co" });
    expect(await prisma.contact.findFirstOrThrow({ where: { workspaceId: u.workspace.id, email: "known@example.test" } })).toMatchObject({ name: "Known", notes: "keep" });
    expect((await send(u, csv)).data.created).toBe(1); // only the person without an email cannot be recognised
  });
  it("needs consent for subscribers, room in the plan, and a role that may write", async () => {
    const u = await makeUser("FREE"), viewer = await join(u.workspace.id, "VIEWER");
    expect((await send(u, "Name,Newsletter\nA,subscribed")).data).toMatchObject({ created: 0, failed: 1 });
    expect((await send(u, "Name,Newsletter,Marketing consent given\nA,subscribed,2026-01-02")).data).toMatchObject({ created: 1, failed: 0 });
    expect((await send(u, `Name\n${Array.from({ length: 101 }, (_, i) => `P${i}`).join("\n")}`)).status).toBe(402);
    expect((await send(u, "Email\na@example.test")).status).toBe(400);
    expect((await send(viewer, "Name\nA")).status).toBe(403);
  });
});

it("fills template placeholders, and keeps those left empty", () => {
  const text = "Hi {{name}}, {{ offer }} ends {{date}}. {{name}}!";
  expect(placeholders(text)).toEqual(["name", "offer", "date"]);
  expect(fillPlaceholders(text, { name: "Ada $&", offer: " 10% " })).toBe("Hi Ada $&, 10% ends {{date}}. Ada $&!");
});

describe("unfinished uploads", () => {
  const send = (as: Awaited<ReturnType<typeof makeUser>>, id: string) => call(parts.POST, "POST", { as, query: `?uploadId=${id}&part=0`, form: new Uint8Array(20) });
  it("are limited, and one sent again after its clean-up is cleaned up too", async () => {
    const u = await makeUser(), ids = Array.from({ length: 6 }, () => crypto.randomUUID());
    for (const id of ids.slice(0, 5)) expect((await send(u, id)).status).toBe(200);
    expect((await send(u, ids[0])).status).toBe(200); // more of an upload already open
    expect((await send(u, ids[5])).status).toBe(429);
    const jobs = () => prisma.job.findMany({ where: { type: "clear_upload", dedupeKey: { contains: ids[0] } } });
    // As if the first clean-up ran an hour ago.
    const [first] = await jobs();
    await prisma.job.update({ where: { id: first.id }, data: { status: "done", dedupeKey: first.dedupeKey!.replace(/\d+$/, (h) => String(Number(h) - 1)) } });
    expect((await send(u, ids[0])).status).toBe(200);
    expect((await jobs()).filter((j) => j.status === "queued")).toHaveLength(1);
  });
  it("hold little memory: one request carries one part, and two files are joined at a time", async () => {
    const u = await makeUser(), form = new FormData();
    form.set("file", new File([new Uint8Array(5 * 1024 * 1024)], "big.png"));
    expect((await call(media.POST, "POST", { as: u, form })).status).toBe(413);
    let now = 0, most = 0;
    await Promise.allSettled(Array.from({ length: 6 }, (_, i) => inTurn(async () => { most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 10)); now--; if (i === 1) throw new Error("one fails"); })));
    expect([most, now]).toEqual([2, 0]);
  });
});

describe("a suspended workspace", () => {
  it("disappears from the web, collects nothing and runs nothing", async () => {
    const u = await makeUser(), workspaceId = u.workspace.id, tag = `s${Date.now()}`;
    await putFile(tag, Buffer.from("x"), "image/png");
    await prisma.mediaAsset.create({ data: { workspaceId, name: "a.png", kind: "image", mimeType: "image/png", sizeBytes: 1, storageKey: tag, publicKey: tag } });
    await prisma.affiliateLink.create({ data: { workspaceId, name: "Shop", code: tag, destinationUrl: "https://shop.test/" } });
    await prisma.landingPage.create({ data: { workspaceId, slug: tag, headline: "Page", body: "", published: true, leadCapture: true } });
    await prisma.workflow.create({ data: { workspaceId, name: "Hello", trigger: "lead.created", enabled: true, conditions: [], actions } });
    const visit = async (n: number) => [
      (await call(shared.GET, "GET", { params: { key: tag } })).status, (await call(go.GET, "GET", { params: { code: tag } })).status,
      (await call(publicPage.POST, "POST", { params: { surface: "landing", slug: tag }, body: { type: "lead", name: "Ada", email: `ada${n}-${tag}@example.test`, consent: true } })).status,
    ];
    expect(await visit(1)).toEqual([200, 302, 200]);
    const run = await prisma.workflowRun.findFirstOrThrow({ where: { workspaceId } });
    await prisma.user.update({ where: { id: u.user.id }, data: { suspendedAt: new Date() } });
    expect(await visit(2)).toEqual([404, 404, 404]);
    await executeRun(run.id, true);
    expect(await prisma.workflowRun.findUniqueOrThrow({ where: { id: run.id } })).toMatchObject({ status: "skipped", error: expect.stringContaining("suspended") });
    await emitEvent(workspaceId, "lead.created", "later", {});
    expect(await prisma.workflowRun.count({ where: { workspaceId } })).toBe(1);
    expect(await prisma.contact.count({ where: { workspaceId } })).toBe(1);
  });
});

describe("other people's choices", () => {
  it("a form filled in by anyone does not undo an unsubscribe", async () => {
    const u = await makeUser(), slug = `u${Date.now()}`, email = `left-${slug}@example.test`;
    await prisma.landingPage.create({ data: { workspaceId: u.workspace.id, slug, headline: "Page", body: "", published: true, leadCapture: true } });
    const c = await prisma.contact.create({ data: { workspaceId: u.workspace.id, name: "Left", email, subscription: "unsubscribed" } });
    await call(publicPage.POST, "POST", { params: { surface: "landing", slug }, body: { type: "lead", name: "x", email, consent: true } });
    expect(await prisma.contact.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ subscription: "unsubscribed", consentAt: null });
  });
  it("approval covers the post that was read, not a later edit", async () => {
    const u = await makeUser(), editor = await join(u.workspace.id, "EDITOR");
    await prisma.workspace.update({ where: { id: u.workspace.id }, data: { requireApproval: true } });
    const p = (await call(posts.POST, "POST", { as: editor, body: { content: "Harmless", platform: "LinkedIn", scheduledAt: inHours(5) } })).data, params = { id: p.id };
    await new Promise((r) => setTimeout(r, 5));
    expect((await call(post.PATCH, "PATCH", { as: editor, params, body: { content: "Changed" } })).status).toBe(200);
    const approve = (seen: string) => call(post.POST, "POST", { as: u, params, body: { action: "approve", seen } });
    expect(await approve(p.updatedAt)).toMatchObject({ status: 409, data: { code: "conflict" } });
    expect((await approve((await call(post.GET, "GET", { as: u, params })).data.updatedAt)).status).toBe(200);
  });
  it("a reset gives an unconfirmed address back to its owner, and keeps two-step sign-in on a confirmed one", async () => {
    for (const [emailVerified, kept] of [[null, false], [new Date(), true]] as const) {
      const u = await makeUser(), token = crypto.randomUUID();
      await prisma.user.update({ where: { id: u.user.id }, data: { emailVerified, mfaEnabledAt: new Date(), mfaSecretEnc: "v1.x" } });
      await prisma.verificationToken.create({ data: { identifier: `reset:${u.user.email}`, token: sha256(token), expires: inHours(1) } });
      expect((await call(reset.POST, "POST", { body: { token, password: "a-new-long-password" } })).status).toBe(200);
      expect(Boolean((await prisma.user.findUniqueOrThrow({ where: { id: u.user.id } })).mfaEnabledAt)).toBe(kept);
    }
  });
});
