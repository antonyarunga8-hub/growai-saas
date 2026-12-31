import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { call, join, makeUser, type Actor } from "../helpers";
import { existsSync } from "node:fs";
import * as tutorials from "@/app/api/v1/tutorials/route";
import { TUTORIALS } from "@/lib/tutorials";
import { CMS_MODULES, CRM_MODULES } from "@/lib/resources/definitions";
import { SETTINGS_TABS } from "@/lib/tabs";
import * as provider from "@/lib/ai/provider";
import * as team from "@/app/api/v1/team/route";
import * as teamTask from "@/app/api/v1/team/[id]/route";
import * as teamSettings from "@/app/api/v1/team/settings/route";
import * as records from "@/app/api/v1/r/[resource]/route";
import * as record from "@/app/api/v1/r/[resource]/[id]/route";
import * as quarter from "@/app/api/v1/quarters/[id]/route";
import * as brief from "@/app/api/v1/briefs/[id]/route";
import * as contentRoute from "@/app/api/v1/content/[id]/route";
import * as workflows from "@/app/api/v1/workflows/route";
import * as webhooks from "@/app/api/v1/webhooks/route";
import * as webhook from "@/app/api/v1/webhooks/[id]/route";
import * as hook from "@/app/api/hooks/[token]/route";
import * as mfa from "@/app/api/v1/me/mfa/route";
import * as token from "@/app/api/v1/auth/token/route";
import * as me from "@/app/api/v1/me/export/route";
import * as crm from "@/app/api/v1/crm/overview/route";
import { runAgentTask, recoverAgentTasks } from "@/lib/ai/team-work";
import { ACTIONS, ROLES } from "@/lib/ai/team";
import { hashPassword } from "@/lib/crypto";
import { totp } from "@/lib/mfa";
import { isPublicAddress, signature, transport, webhookUrlProblem } from "@/lib/webhooks";
import { emitEvent } from "@/lib/automation/events";
import { executeRun } from "@/lib/automation/runner";
import { DAY, isoDay, startOfWeek } from "@/lib/dates";
import { quarterEnd, reviewsDue, spreadDays, takeTurns } from "@/lib/quarter";

type Actions = Partial<Record<string, object[]>>;
let seen: { user: string; jsonSchema: Record<string, unknown> }[] = [];
/** Answers in the requested format, with the given actions and nothing else. */
function answer(make: (schema: never) => Actions, extra: object = {}) {
  vi.spyOn(provider, "getProvider").mockReturnValue({ name: "test", model: "test", isUnsafe: async () => false, complete: async (r) => {
    seen.push(r);
    const props = (r.jsonSchema as { properties: { actions: { properties: Record<string, unknown> } } }).properties.actions.properties;
    const actions = { ...Object.fromEntries(Object.keys(props).map((k) => [k, []])), ...make(props as never) };
    return { text: JSON.stringify({ summary: "Summary", findings: [], actions, ...extra }), model: "test", promptTokens: 1, completionTokens: 1 };
  } });
}
const add = async (a: Actor, resource: string, body: object) => { const r = await call(records.POST, "POST", { as: a, params: { resource }, body }); expect(r.status, JSON.stringify(r.data)).toBe(200); return r.data; };
const nextMonday = () => isoDay(new Date(startOfWeek().getTime() + 7 * DAY));
async function plan(a: Actor, startsAt = nextMonday()) {
  const q = await add(a, "quarters", { name: "Q1", startsAt, status: "active", budgetCents: 50_000 });
  const tips = await add(a, "pillars", { name: "Tips", quarterId: q.id, weight: 2 }), stories = await add(a, "pillars", { name: "Stories", quarterId: q.id });
  await add(a, "channels", { platform: "Instagram", quarterId: q.id, postsPerWeek: 3, formats: ["Carousel", "Reel"] });
  return { q, tips, stories };
}
const assignTask = async (a: Actor, role: string, capability: string, more: object = {}) => { const r = await call(team.POST, "POST", { as: a, body: { role, capability, ...more } }); expect(r.status, JSON.stringify(r.data)).toBe(200); return r.data.id as string; };
const see = async (a: Actor, id: string) => (await call(teamTask.GET, "GET", { as: a, params: { id } })).data;

beforeEach(() => { seen = []; });
afterEach(() => vi.restoreAllMocks());

describe("90-day plan", () => {
  it("spreads posts through the week and shares them by weight", () => {
    expect([1, 2, 3, 5].map(spreadDays)).toEqual([[2], [1, 3], [0, 2, 4], [0, 1, 2, 3, 4]]);
    expect(new Set(spreadDays(7)).size).toBe(7);
    expect(takeTurns([{ k: "a", weight: 2 }, { k: "b", weight: 1 }], 6).map((x) => x.k).join("")).toBe("abaaba");
  });
  it("lays out thirteen weeks once, starting on a Monday", async () => {
    const a = await makeUser(), { q, tips } = await plan(a, isoDay(new Date(startOfWeek().getTime() + 9 * DAY)));
    expect(new Date(q.startsAt).getUTCDay()).toBe(1);
    const lay = () => call(quarter.POST, "POST", { as: a, params: { id: q.id }, body: { action: "lay_out" } });
    const [one, two] = await Promise.all([lay(), lay()]);
    expect([one.data.created, two.data.created].sort((x, y) => x - y)).toEqual([0, 39]);
    const { data } = await call(quarter.GET, "GET", { as: a, params: { id: q.id } });
    expect(data.briefs).toHaveLength(39);
    expect(data.stages.planned).toBe(39);
    expect(data.briefs.filter((b: { pillarId: string }) => b.pillarId === tips.id)).toHaveLength(26);
    expect(data.briefs.every((b: { plannedFor: string }) => new Date(b.plannedFor) < quarterEnd({ startsAt: new Date(q.startsAt) }))).toBe(true);
  });
  it("takes a brief from idea to published, and reads its stage from what really happened", async () => {
    const a = await makeUser(), { q, tips } = await plan(a);
    await prisma.workspace.update({ where: { id: a.workspace.id }, data: { requireApproval: true } });
    const b = await add(a, "briefs", { title: "Freezer meals", plannedFor: nextMonday(), platform: "Instagram", quarterId: q.id, pillarId: tips.id, caption: "Cook once.", callToAction: "Save this", hashtags: "#prep" });
    const act = (body: object) => call(brief.POST, "POST", { as: a, params: { id: b.id }, body });
    const stage = async () => (await call(record.GET, "GET", { as: a, params: { resource: "briefs", id: b.id } })).data.record.stage;
    expect(await stage()).toBe("planned");
    expect((await act({ action: "schedule" })).status).toBe(409);
    const [d1, d2] = await Promise.all([act({ action: "draft" }), act({ action: "draft" })]);
    expect(d1.data.id).toBe(d2.data.id);
    expect(await prisma.contentItem.count({ where: { workspaceId: a.workspace.id } })).toBe(1);
    expect(await stage()).toBe("drafting");
    expect((await act({ action: "schedule" })).data.code).toBe("needs_approval");
    for (const action of ["submit", "approve"]) await call(contentRoute.POST, "POST", { as: a, params: { id: d1.data.id }, body: { action } });
    expect(await stage()).toBe("approved");
    expect((await prisma.contentReview.findMany({ where: { contentItemId: d1.data.id }, orderBy: { createdAt: "asc" } })).map((r) => r.action)).toEqual(["submit", "approve"]);
    const post = await act({ action: "schedule" });
    expect(post.data).toMatchObject({ content: "Cook once.\n\nSave this", hashtags: "#prep", contentItemId: d1.data.id });
    expect((await act({ action: "schedule" })).status).toBe(409);
    expect(await stage()).toBe("scheduled");
    // Nobody can type a stage in.
    expect((await call(record.PATCH, "PATCH", { as: a, params: { resource: "briefs", id: b.id }, body: { stage: "published" } })).status).toBe(400);
    expect((await act({ action: "adapt", platforms: ["LinkedIn", "Instagram"] })).data.created).toBe(1);
  });
  it("files each week's review once, from measured records, and keeps the notes", async () => {
    const a = await makeUser(), start = new Date(startOfWeek().getTime() - 7 * DAY), { q, tips } = await plan(a, isoDay(start));
    const item = await add(a, "content", { title: "T", body: "B", platform: "Instagram" });
    const b = await add(a, "briefs", { title: "T", plannedFor: isoDay(new Date(start.getTime() + DAY)), platform: "Instagram", quarterId: q.id, pillarId: tips.id });
    await add(a, "briefs", { title: "Missed", plannedFor: isoDay(new Date(start.getTime() + 2 * DAY)), platform: "Instagram", quarterId: q.id });
    await prisma.contentBrief.update({ where: { id: b.id }, data: { contentItemId: item.id } });
    await prisma.scheduledPost.create({ data: { content: "B", platform: "Instagram", scheduledAt: start, publishedAt: new Date(start.getTime() + DAY), status: "published", userId: a.user.id, workspaceId: a.workspace.id, contentItemId: item.id, metric: { create: { likes: 5, comments: 2, source: "manual" } } } });
    expect((await reviewsDue(new Date())).filter((r) => r.quarter.id === q.id)).toHaveLength(1);
    expect((await reviewsDue(new Date())).filter((r) => r.quarter.id === q.id)).toHaveLength(0);
    const { data } = await call(quarter.GET, "GET", { as: a, params: { id: q.id } });
    expect(data.reviews[0].data).toMatchObject({ planned: 2, published: 1, engagements: 7, measuredPosts: 1 });
    await call(quarter.POST, "POST", { as: a, params: { id: q.id }, body: { action: "note", reviewId: data.reviews[0].id, learned: "Reels work", change: "" } });
    await call(quarter.POST, "POST", { as: a, params: { id: q.id }, body: { action: "review", kind: "weekly", index: 0 } });
    expect((await prisma.quarterReview.findMany({ where: { quarterId: q.id } })).map((r) => r.learned)).toEqual(["Reels work"]);
    expect((await call(quarter.POST, "POST", { as: a, params: { id: q.id }, body: { action: "review", kind: "weekly", index: 5 } })).status).toBe(400);
  });
  it("is closed to other workspaces and to clients", async () => {
    const a = await makeUser(), b = await makeUser(), { q, tips } = await plan(a), client = await join(a.workspace.id, "CLIENT");
    for (const x of [b, client]) expect([403, 404]).toContain((await call(quarter.GET, "GET", { as: x, params: { id: q.id } })).status);
    expect((await call(records.POST, "POST", { as: b, params: { resource: "briefs" }, body: { title: "x", plannedFor: nextMonday(), platform: "X", pillarId: tips.id } })).status).toBe(400);
    expect((await call(team.POST, "POST", { as: b, body: { role: "strategist", capability: "build_plan", quarterId: q.id } })).status).toBe(404);
  });
});

describe("AI marketing team", () => {
  it("has the eleven roles, each with skills and only known actions", () => {
    expect(ROLES).toHaveLength(11);
    for (const r of ROLES) { expect(r.responsibilities.length).toBeGreaterThan(1); for (const c of r.capabilities) expect(c.actions.every((x) => x in ACTIONS)).toBe(true); }
  });
  it("changes nothing until a person approves, then does it for real", async () => {
    const a = await makeUser();
    answer(() => ({ create_content: [{ title: "One", body: "Body", platform: "X", format: "Post" }, { title: "Two", body: "Body", platform: "X", format: "Post" }] }));
    const id = await assignTask(a, "copywriter", "write_copy", { assignment: "Two posts" });
    expect((await prisma.job.findFirst({ where: { dedupeKey: `agent:${id}` } }))?.type).toBe("agent_task");
    await runAgentTask(id, false);
    let t = await see(a, id);
    expect(t.status).toBe("awaiting_approval");
    expect(await prisma.contentItem.count({ where: { workspaceId: a.workspace.id } })).toBe(0);
    const decide = () => call(teamTask.POST, "POST", { as: a, params: { id }, body: { action: "review", approve: ["1"] } });
    expect((await Promise.all([decide(), decide()])).map((r) => r.status).sort()).toEqual([200, 409]);
    t = await see(a, id);
    expect(t.actions.map((x: { status: string }) => x.status)).toEqual(["done", "declined"]);
    expect(t.status).toBe("completed");
    expect((await prisma.contentItem.findMany({ where: { workspaceId: a.workspace.id } })).map((c) => [c.title, c.status])).toEqual([["One", "draft"]]);
    await runAgentTask(id, true);
    expect(seen).toHaveLength(1);
  });
  it("lets editors approve drafts but not consequential steps", async () => {
    const a = await makeUser(), editor = await join(a.workspace.id, "EDITOR"), viewer = await join(a.workspace.id, "VIEWER");
    answer(() => ({ create_campaign: [{ name: "Launch", objective: "Sales", brief: "b", budget: 200, kpiMetric: "orders", kpiTarget: 10, startsInDays: 1, days: 14 }], create_task: [{ title: "Book photographer", reason: "r", dueInDays: 3, priority: "normal" }] }));
    const id = await assignTask(editor, "creative", "plan_campaign", { assignment: "Launch" });
    await runAgentTask(id, false);
    const { actions } = await see(editor, id), of = (type: string) => actions.find((x: { type: string }) => x.type === type).id;
    const go = (as: Actor | typeof editor, approve: string[]) => call(teamTask.POST, "POST", { as, params: { id }, body: { action: "review", approve } });
    expect((await go(viewer, [])).status).toBe(403);
    expect((await go(editor, [of("create_campaign")])).status).toBe(403);
    expect(await prisma.campaign.count({ where: { workspaceId: a.workspace.id } })).toBe(0);
    expect((await go({ ...a, ws: a.workspace.id } as never, [of("create_campaign"), of("create_task")])).status).toBe(200);
    expect(await prisma.campaign.findFirst({ where: { workspaceId: a.workspace.id } })).toMatchObject({ status: "planning", budgetCents: 20_000 });
  });
  it("saves drafts by itself only when allowed, and never consequential steps", async () => {
    const a = await makeUser();
    await call(teamSettings.PUT, "PUT", { as: a, body: { role: "creative", autonomy: "drafts", instructions: "Keep it calm" } });
    answer(() => ({ create_campaign: [{ name: "Launch", objective: "Sales", brief: "b", budget: 0, kpiMetric: "orders", kpiTarget: 10, startsInDays: 1, days: 14 }], create_task: [{ title: "Plan shoot", reason: "r", dueInDays: 3, priority: "normal" }] }));
    const id = await assignTask(a, "creative", "plan_campaign");
    await runAgentTask(id, false);
    const t = await see(a, id);
    expect(t.actions.map((x: { type: string; status: string }) => `${x.type}:${x.status}`).sort()).toEqual(["create_campaign:proposed", "create_task:done"]);
    expect(seen[0].user).toContain("Keep it calm");
  });
  it("only offers record ids the role was shown, and reports a failed step as failed", async () => {
    const a = await makeUser(), other = await makeUser(), { q, tips } = await plan(a);
    await prisma.campaign.create({ data: { workspaceId: other.workspace.id, name: "Secret campaign" } });
    const b = await add(a, "briefs", { title: "Tips: idea needed", plannedFor: new Date(new Date(q.startsAt).getTime() + DAY).toISOString(), platform: "Instagram", quarterId: q.id, pillarId: tips.id });
    answer((p) => { expect((p as { write_brief: { items: { properties: { briefId: unknown } } } }).write_brief.items.properties.briefId).toMatchObject({ type: "string" }); return { write_brief: [{ briefId: b.id, title: "New", brief: "b", caption: "c", creativeDirection: "d", hashtags: ["#Meal prep", "meal prep"], callToAction: "Save" }] }; });
    const id = await assignTask(a, "content_strategist", "fill_briefs", { quarterId: q.id, week: 0 });
    await runAgentTask(id, false);
    expect(JSON.stringify(seen[0].jsonSchema)).toContain(b.id);
    expect(JSON.stringify(seen)).not.toContain("Secret campaign");
    await prisma.contentBrief.update({ where: { id: b.id }, data: { caption: "Mine" } });
    const r = await call(teamTask.POST, "POST", { as: a, params: { id }, body: { action: "review", approve: ["1"] } });
    expect(r.data.actions[0]).toMatchObject({ status: "failed", error: "Someone has already written this brief" });
    expect((await prisma.contentBrief.findUniqueOrThrow({ where: { id: b.id } })).caption).toBe("Mine");
  });
  it("lets the director assign colleagues, who then need their own approval", async () => {
    const a = await makeUser();
    answer(() => ({ delegate: [{ role: "analyst", capability: "explain_results", assignment: "Why did reach fall?", reason: "r" }] }));
    const id = await assignTask(a, "director", "direct_week");
    await runAgentTask(id, false);
    await call(teamTask.POST, "POST", { as: a, params: { id }, body: { action: "review", approve: ["1"] } });
    const [child] = (await see(a, id)).children;
    expect(child).toMatchObject({ role: "analyst", status: "queued" });
  });
  it("fails honestly: nothing to do, role off, requester gone, and an interrupted step", async () => {
    const a = await makeUser(), editor = await join(a.workspace.id, "EDITOR");
    answer(() => ({}));
    const id = await assignTask(a, "community", "draft_replies");
    await expect(runAgentTask(id, false)).rejects.toThrow("no open conversations");
    expect((await see(a, id)).status).toBe("failed");
    expect(seen).toHaveLength(0);
    const gone = await assignTask(editor, "analyst", "explain_results");
    await prisma.membership.deleteMany({ where: { userId: editor.user.id, workspaceId: a.workspace.id } });
    await expect(runAgentTask(gone, false)).rejects.toThrow("left the workspace");
    await call(teamSettings.PUT, "PUT", { as: a, body: { role: "seo", enabled: false } });
    expect((await call(team.POST, "POST", { as: a, body: { role: "seo", capability: "improve_discovery" } })).status).toBe(409);
    const cut = await prisma.agentTask.create({ data: { workspaceId: a.workspace.id, role: "analyst", capability: "explain_results", title: "x", status: "applying", actions: [{ id: "1", type: "create_task", input: {}, status: "running" }, { id: "2", type: "create_task", input: {}, status: "proposed" }] } });
    await recoverAgentTasks(new Date(Date.now() + 11 * 60_000));
    expect(await see(a, cut.id)).toMatchObject({ status: "awaiting_approval", actions: [{ status: "failed" }, { status: "proposed" }] });
  });
});

describe("automation additions", () => {
  const flow = (a: Actor, body: object) => call(workflows.POST, "POST", { as: a, body: { name: "F", conditions: [], enabled: true, requireApproval: false, ...body } });
  it("waits for days, then carries on with the steps it started with", async () => {
    const a = await makeUser();
    const w = await flow(a, { trigger: "lead.created", actions: [{ type: "wait", days: 3 }, { type: "create_task", title: "Check in with {{name}}", dueInDays: 0 }] });
    await emitEvent(a.workspace.id, "lead.created", "k", { name: "Bea" });
    const run = await prisma.workflowRun.findFirstOrThrow({ where: { workflowId: w.data.id } });
    await executeRun(run.id, false);
    expect((await prisma.workflowRun.findUniqueOrThrow({ where: { id: run.id } })).status).toBe("waiting");
    const job = await prisma.job.findUniqueOrThrow({ where: { dedupeKey: `workflow:${run.id}:1` } });
    expect(Math.round((job.runAt.getTime() - Date.now()) / DAY)).toBe(3);
    await prisma.workflow.update({ where: { id: w.data.id }, data: { actions: [] } });
    await executeRun(run.id, false);
    expect((await prisma.task.findMany({ where: { workspaceId: a.workspace.id } })).map((t) => t.title)).toEqual(["Check in with Bea"]);
  });
  it("starts from an incoming webhook, adds the person once, and never exposes the address again", async () => {
    const a = await makeUser();
    await flow(a, { trigger: "webhook.received", actions: [{ type: "add_contact", stage: "lead", tag: "site" }, { type: "set_contact_stage", stage: "prospect" }] });
    const made = await call(webhooks.POST, "POST", { as: a, body: { direction: "in", name: "Site form" } });
    const secret = made.data.address.split("/").pop();
    const send = (t: string, body: unknown = { event: "signup", name: "Bea", email: "Bea@Example.test" }) => call(hook.POST as never, "POST", { params: { token: t }, body, headers: { "idempotency-key": "same" } });
    expect((await send("wrong")).status).toBe(404);
    expect((await send(secret, { name: 5 })).status).toBe(400);
    expect([(await send(secret)).status, (await send(secret)).status]).toEqual([202, 202]);
    const runs = await prisma.workflowRun.findMany({ where: { workspaceId: a.workspace.id } });
    expect(runs).toHaveLength(1);
    await executeRun(runs[0].id, true);
    expect(await prisma.contact.findFirst({ where: { workspaceId: a.workspace.id } })).toMatchObject({ email: "bea@example.test", stage: "prospect", tags: ["site"] });
    expect(JSON.stringify((await call(webhooks.GET, "GET", { as: a })).data)).not.toContain(secret);
  });
  it("signs outgoing webhooks and refuses private addresses", async () => {
    const a = await makeUser(), b = await makeUser();
    for (const url of ["http://example.com/x", "https://127.0.0.1/", "https://[::1]/", "https://169.254.169.254/latest", "https://localhost/", "https://10.1.2.3/", "https://[::ffff:10.0.0.1]/", "https://u:p@example.com/", "https://db.internal/", "https://2130706433/"]) expect(webhookUrlProblem(url), url).not.toBeNull();
    expect(webhookUrlProblem("https://hooks.example.com/a")).toBeNull();
    expect(["8.8.8.8", "2606:4700::1111"].every(isPublicAddress)).toBe(true);
    expect((await call(webhooks.POST, "POST", { as: a, body: { direction: "out", name: "n", url: "https://192.168.1.1/" } })).status).toBe(400);
    const w = await call(webhooks.POST, "POST", { as: a, body: { direction: "out", name: "n", url: "https://hooks.example.com/a" } });
    const sent = vi.spyOn(transport, "post").mockResolvedValue(204);
    expect((await call(webhook.POST, "POST", { as: b, params: { id: w.data.id }, body: { action: "test" } })).status).toBe(400);
    expect((await call(webhook.POST, "POST", { as: a, params: { id: w.data.id }, body: { action: "test" } })).status).toBe(200);
    expect(sent).toHaveBeenCalledTimes(1);
    const [, body, headers] = sent.mock.calls[0], at = Number(headers["X-GrowAI-Signature"].match(/t=(\d+)/)![1]);
    expect(headers["X-GrowAI-Signature"]).toBe(signature(w.data.secret, at, body));
    sent.mockResolvedValue(302);
    expect((await call(webhook.POST, "POST", { as: a, params: { id: w.data.id }, body: { action: "test" } })).data.error).toContain("redirects");
    expect((await prisma.webhookDelivery.findMany({ where: { endpointId: w.data.id }, orderBy: { createdAt: "asc" } })).map((d) => d.ok)).toEqual([true, false]);
  });
});

describe("records", () => {
  it("keeps the previous version of a record and restores it", async () => {
    const a = await makeUser(), b = await makeUser();
    const t = await add(a, "templates", { name: "Launch", body: "First" });
    const at = { resource: "templates", id: t.id };
    await call(record.PATCH, "PATCH", { as: a, params: at, body: { body: "Second" } });
    await call(record.PATCH, "PATCH", { as: a, params: at, body: { body: "Second" } });
    const { data } = await call(record.GET, "GET", { as: a, params: at });
    expect(data.revisions).toHaveLength(1);
    const restore = (as: Actor) => call(record.POST, "POST", { as, params: at, body: { action: "restore", revisionId: data.revisions[0].id } });
    expect((await restore(b)).status).toBe(404);
    expect((await restore(a)).data.body).toBe("First");
  });
  it("needs an address before a help page can be published", async () => {
    const a = await makeUser();
    expect((await call(records.POST, "POST", { as: a, params: { resource: "knowledge" }, body: { title: "Refunds", body: "x", published: true } })).status).toBe(400);
    await add(a, "knowledge", { title: "Refunds", body: "x", published: true, slug: `refunds-${Date.now()}` });
  });
  it("reports the CRM from its own records only", async () => {
    const a = await makeUser(), b = await makeUser();
    await add(b, "contacts", { name: "Other" });
    await add(a, "contacts", { name: "Ada", kind: "influencer", subscription: "subscribed" });
    await add(a, "deals", { title: "D", pipeline: "INFLUENCER", stage: "won", valueCents: 5000 });
    const { data } = await call(crm.GET, "GET", { as: a });
    expect(data.contacts).toMatchObject({ total: 1, subscribed: 1 });
    expect(data.last90Days).toMatchObject({ won: 1, wonCents: 5000, winRate: 100 });
  });
});

describe("guided tours", () => {
  it("keeps each person's place, and reports real progress rather than finished tours", async () => {
    const a = await makeUser(), b = await join(a.workspace.id, "EDITOR");
    const save = (step: number, status: string) => call(tutorials.POST, "POST", { as: a, body: { tutorialId: "crm", step, status } });
    const mine = async (as: Actor | typeof b) => (await call(tutorials.GET, "GET", { as })).data;
    await save(2, "dismissed");
    expect((await mine(a)).progress).toMatchObject([{ tutorialId: "crm", step: 2, status: "dismissed" }]);
    await save(40, "completed");
    await save(0, "started");
    expect((await mine(a)).progress).toMatchObject([{ step: 0, status: "completed" }]);
    expect((await mine(b)).progress).toEqual([]);
    expect((await mine(a)).facts.contacts).toBe(false);
    await add(a, "contacts", { name: "Ada" });
    expect((await mine(a)).facts.contacts).toBe(true);
    expect((await call(tutorials.POST, "POST", { as: a, body: { tutorialId: "nope", step: 0, status: "started" } })).status).toBe(404);
  });
  it("only points at screens that exist", () => {
    for (const t of TUTORIALS) for (const h of [t.href, ...t.steps.flatMap((s) => s.href ?? [])]) {
      const [, , ...rest] = h.split("?")[0].split("/"), dir = `src/app/dashboard${rest.length ? `/${rest.join("/")}` : ""}`;
      const known = existsSync(`${dir}/page.tsx`) || (rest[0] === "crm" && CRM_MODULES.some((m) => m.key === rest[1])) || (rest[0] === "cms" && CMS_MODULES.some((m) => m.key === rest[1])) || (rest[0] === "settings" && rest[1] in SETTINGS_TABS);
      expect(known, `${t.id}: ${h}`).toBe(true);
    }
  });
});

describe("two-step sign-in", () => {
  it("matches the RFC 6238 test vectors", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect([59, 1111111109, 2000000000].map((t) => totp(secret, Math.floor(t / 30)))).toEqual(["287082", "081804", "279037"]);
  });
  it("asks for a code after the password, takes each code once, and accepts a recovery code once", async () => {
    const a = await makeUser(), password = "correct-horse-battery";
    await prisma.user.update({ where: { id: a.user.id }, data: { passwordHash: await hashPassword(password) } });
    const act = (body: object) => call(mfa.POST, "POST", { as: a, body }), signIn = (code?: string) => call(token.POST, "POST", { body: { grant: "password", email: a.user.email, password, code } });
    expect((await act({ action: "start", password: "wrong-password" })).status).toBe(400);
    const { secret } = (await act({ action: "start", password })).data;
    expect((await signIn()).status).toBe(200); // not on until confirmed
    const step = Math.floor(Date.now() / 30_000);
    const { recoveryCodes } = (await act({ action: "confirm", code: totp(secret, step - 1) })).data;
    expect(recoveryCodes).toHaveLength(10);
    expect((await signIn()).data.code).toBe("mfa_required");
    expect((await signIn(totp(secret, step - 1))).data.code).toBe("mfa_invalid"); // already used
    expect((await signIn(totp(secret, step))).status).toBe(200);
    const both = await Promise.all([signIn(recoveryCodes[0]), signIn(recoveryCodes[0])]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 401]);
    expect((await call(token.POST, "POST", { body: { grant: "password", email: a.user.email, password: "wrong-password" } })).data.code).toBe("invalid_credentials");
    const exported = JSON.stringify((await call(me.GET, "GET", { as: a })).data);
    expect(exported).not.toContain("mfaSecretEnc");
    expect((await act({ action: "disable", password, code: recoveryCodes[1] })).data.enabled).toBe(false);
    expect((await signIn()).status).toBe(200);
  });
});
