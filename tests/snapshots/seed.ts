/**
 * Makes two accounts through the public API for the documentation pictures: one with example records, one left empty.
 * Every record is named "Example" so that nobody can take it for a real customer or result.
 *   npx tsx tests/snapshots/seed.ts > snapshot-accounts.json
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { E2E_ORIGIN } from "../env";

const day = (n: number) => new Date(Date.now() + n * 86_400_000), date = (n: number) => day(n).toISOString().slice(0, 10);
async function account(name: string) {
  const email = `${name.toLowerCase().replace(/\W+/g, "-")}-${randomUUID().slice(0, 8)}@example.test`, password = randomUUID();
  let token = "";
  const call = async (path: string, method = "GET", body?: unknown) => {
    const r = await fetch(`${E2E_ORIGIN}/api/v1/${path}`, { method, headers: { "Content-Type": "application/json", Origin: E2E_ORIGIN, ...(token && { Authorization: `Bearer ${token}` }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${text}`);
    return text ? JSON.parse(text) : null;
  };
  await call("auth/register", "POST", { name, email, password, timezone: "Africa/Nairobi" });
  token = (await call("auth/token", "POST", { grant: "password", email, password, device: "Snapshots" })).accessToken;
  await call("me", "PATCH", { onboarded: true });
  const upload = async (file: string, name: string) => {
    const form = new FormData(); form.set("file", new File([readFileSync(file)], name, { type: "image/png" }));
    const r = await fetch(`${E2E_ORIGIN}/api/v1/media`, { method: "POST", headers: { Origin: E2E_ORIGIN, Authorization: `Bearer ${token}` }, body: form });
    if (!r.ok) throw new Error(`media: ${r.status} ${await r.text()}`);
  };
  return { email, password, call, upload };
}
async function main() {
  const { call, upload, ...full } = await account("Example User");
  const { call: _c, upload: _u, ...empty } = await account("Empty Example");
  const { call: _s, upload: _v, ...staff } = await account("Example Administrator"); // scripts/snapshots.sh gives this one the admin console
  await call("workspaces/current", "PATCH", { name: "Example workspace (test data)", niche: "Example: meal prep for night-shift nurses", audience: "Example audience", goals: "Example goal", platforms: ["Instagram", "LinkedIn"], weeklyPosts: 4 });
  const contacts = [];
  for (const [i, stage] of ["lead", "lead", "prospect", "customer", "customer", "follower"].entries()) contacts.push(await call("r/contacts", "POST", { name: `Example contact ${i + 1}`, email: `contact${i + 1}@example.test`, stage, tags: ["example"], subscription: i % 2 ? "subscribed" : "none" }));
  await call("r/contacts", "POST", { name: "Example influencer", kind: "influencer", audienceSize: 12000, rateCents: 25000 });
  for (const [title, pipeline, stage, valueCents] of [["Example sponsorship", "PARTNERSHIP", "proposal", 125000], ["Example retainer", "SALES", "negotiation", 80000], ["Example collaboration", "INFLUENCER", "contacted", 40000], ["Example closed deal", "SALES", "won", 60000]] as const) await call("r/deals", "POST", { title, pipeline, stage, valueCents, contactId: contacts[0].id });
  await call("r/activities", "POST", { type: "call", body: "Example note: agreed to talk next week", occurredAt: new Date().toISOString(), contactId: contacts[0].id });
  const campaign = await call("r/campaigns", "POST", { name: "Example campaign", status: "active", objective: "Example objective", budgetCents: 40000, spentCents: 12000, startsAt: date(-5), endsAt: date(25) });
  for (const [title, due] of [["Example task: send media kit", 2], ["Example task: review drafts", 5]] as const) await call("r/tasks", "POST", { title, dueAt: date(due), campaignId: campaign.id });
  await call("r/objectives", "POST", { title: "Example objective: publish 12 posts", metric: "posts_published", target: 12, startsAt: date(-10), endsAt: date(20) });
  await call("analytics", "POST", { source: "manual", rows: Array.from({ length: 20 }, (_, i) => ({ platform: "Instagram", date: date(i - 19), followers: 1200 + i * 9 + (i % 3) * 4, reach: 900 + i * 20, engagements: 60 + i })) });
  for (let i = 0; i < 3; i++) await call("r/content", "POST", { title: `Example draft ${i + 1}`, body: "Example text for a post.", platform: "Instagram" });
  const quarter = await call("r/quarters", "POST", { name: "Example quarter", goal: "Example goal: reach nurses who cook", startsAt: date(-7), status: "active", budgetCents: 90000 });
  for (const [name, weight] of [["Example pillar: quick meals", 2], ["Example pillar: stories", 1]] as const) await call("r/pillars", "POST", { name, weight, quarterId: quarter.id });
  await call("r/channels", "POST", { platform: "Instagram", quarterId: quarter.id, postsPerWeek: 3, formats: ["Reel", "Carousel"], objective: "Example: be found" });
  await call("r/channels", "POST", { platform: "LinkedIn", quarterId: quarter.id, postsPerWeek: 1, objective: "Example: reach employers" });
  await call(`quarters/${quarter.id}`, "POST", { action: "lay_out" });
  const { briefs } = await call(`quarters/${quarter.id}`), first = briefs[0];
  await call(`r/briefs/${first.id}`, "PATCH", { title: "Example brief: freezer meals", brief: "Example brief text", caption: "Example caption: cook once, eat three times.", callToAction: "Example: save this" });
  await call(`briefs/${first.id}`, "POST", { action: "draft" });
  await call(`briefs/${first.id}`, "POST", { action: "schedule", scheduledAt: day(1).toISOString() });
  for (let i = 0; i < 4; i++) {
    const p = await call("posts", "POST", { content: `Example post ${i + 1}`, platform: i % 2 ? "LinkedIn" : "Instagram", scheduledAt: day(i + 1).toISOString() });
    if (i < 2) { await call(`posts/${p.id}`, "POST", { action: "mark_published" }); await call(`posts/${p.id}`, "POST", { action: "metrics", likes: 20 + i * 5, comments: 4, reach: 400 }); }
  }
  await call(`quarters/${quarter.id}`, "POST", { action: "review", kind: "weekly", index: 0 });
  await call("r/templates", "POST", { name: "Example template", kind: "caption", body: "Example: {{topic}} in three steps" });
  await call("r/knowledge", "POST", { title: "Example brand voice", body: "Example guidance for the AI.", kind: "brand_voice" });
  const { recipes } = await call("workflows");
  await call("workflows", "POST", recipes[0]);
  // The automation really runs: a campaign page is published and a form on it is sent, as a visitor would.
  const slug = `example-${randomUUID().slice(0, 8)}`;
  await call("r/landing-pages", "POST", { slug, headline: "Example campaign page", body: "Example text.", published: true, leadCapture: true });
  await call(`public/landing/${slug}`, "POST", { type: "lead", name: "Example visitor", email: "visitor@example.test", consent: true });
  for (let i = 0; i < 30; i++) { if ((await call("workflows")).runs.some((r: { status: string }) => r.status === "succeeded")) break; await new Promise((r) => setTimeout(r, 1000)); }
  await upload("assets/brand/png/growai-avatar.png", "growai-avatar.png");
  await upload("assets/brand/png/growai-github-social-preview.png", "growai-preview.png");
  const { items: [draft] } = await call("r/content");
  await call(`content/${draft.id}`, "POST", { action: "submit" });
  const report = await call("reports", "POST", { type: "weekly" });
  await call("members", "POST", { email: "example-client@example.test", role: "CLIENT" });
  const task = await call("team", "POST", { role: "copywriter", capability: "write_copy", assignment: "Example assignment: announce the freezer guide" });
  // The worker does this. Its text comes from the test stand-in for the AI provider.
  for (let i = 0; i < 60; i++) { const { status } = await call(`team/${task.id}`); if (!["queued", "working"].includes(status)) break; await new Promise((r) => setTimeout(r, 1000)); }
  console.log(JSON.stringify({ full, empty, staff, ids: { content: draft.id, report: report.id, quarter: quarter.id, brief: first.id, task: task.id, contact: contacts[0].id, campaign: campaign.id } }));
}
main().catch((e) => { console.error(e); process.exit(1); });
