import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { COURSES } from "../../src/lib/academy";
import { CMS_MODULES, CRM_MODULES } from "../../src/lib/resources/definitions";
import { publicTools } from "../../src/lib/ai/tools";
import { ADMIN_TABS, SETTINGS_TABS } from "../../src/lib/tabs";
import { call, onboard, register } from "./helpers";

const DB = "postgresql://postgres:postgres@localhost:54331/growai_e2e";
const PUBLIC = ["/", "/pricing", "/login", "/register", "/forgot", "/reset", "/verify", "/terms", "/privacy", "/cookies"];
const APP = [
  "/dashboard", ...["calendar", "social", "inbox", "analytics", "analytics?tab=objectives", "director", "reports", "media", "bio", "automations", "competitors", "academy", "academy?lesson=audience", "notifications", "support", "studio", "studio/history", "team", "team?tab=settings", "plan", "plan?tab=strategy", "plan?tab=targets", "plan?tab=tasks", "plan?tab=reviews", "crm", "help"].map((p) => `/dashboard/${p}`),
  ...publicTools().map((t) => `/dashboard/studio/${t.key}`), ...CRM_MODULES.map((m) => `/dashboard/crm/${m.key}`), ...CMS_MODULES.map((m) => `/dashboard/cms/${m.key}`),
  ...Object.keys(SETTINGS_TABS).map((t) => `/dashboard/settings/${t}`), ...Object.keys(ADMIN_TABS).map((t) => `/dashboard/admin/${t}`), "/onboarding",
];
test("every screen loads without errors, overflow or dead internal links", async ({ page }) => {
  test.setTimeout(900_000);
  const problems: string[] = [];
  let at = "";
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("net::ERR_ABORTED")) problems.push(`${at}: console ${m.text().slice(0, 300)}`); });
  page.on("pageerror", (e) => problems.push(`${at}: threw ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400 && r.url().includes("localhost")) problems.push(`${at}: ${r.status()} ${r.url()}`); });

  const email = await register(page, "Crawler");
  await onboard(page);
  execSync(`npx tsx scripts/grant-admin.ts ${email}`, { env: { ...process.env, DATABASE_URL: DB, DIRECT_URL: DB } });
  // Enough data to draw charts, boards and tables.
  const days = (n: number) => new Date(Date.now() + n * 86_400_000);
  const contact = await call(page, "r/contacts", "POST", { name: "Wanjiru Kamau", email: "wanjiru@example.test", stage: "lead", tags: ["nurse", "newsletter"] });
  await call(page, "r/deals", "POST", { title: "Lunchbox sponsorship", valueCents: 125000, contactId: contact.id });
  await call(page, "r/campaigns", "POST", { name: "January reset", status: "active", startsAt: days(-3).toISOString().slice(0, 10), endsAt: days(20).toISOString().slice(0, 10) });
  await call(page, "r/tasks", "POST", { title: "Send media kit", dueAt: days(2).toISOString().slice(0, 10) });
  await call(page, "r/objectives", "POST", { title: "Publish 12 posts", metric: "posts_published", target: 12, startsAt: days(-10).toISOString().slice(0, 10), endsAt: days(20).toISOString().slice(0, 10) });
  await call(page, "analytics", "POST", { source: "manual", rows: Array.from({ length: 20 }, (_, i) => ({ platform: "Instagram", date: days(i - 19).toISOString().slice(0, 10), followers: 1200 + i * 9 + (i % 3) * 4, reach: 900 + i * 20, engagements: 60 + i })) });
  const quarter = await call(page, "r/quarters", "POST", { name: "First quarter", goal: "Reach nurses who cook", startsAt: days(-7).toISOString().slice(0, 10), status: "active", budgetCents: 90000 });
  await call(page, "r/pillars", "POST", { name: "Quick meals", quarterId: quarter.id, weight: 2 });
  await call(page, "r/channels", "POST", { platform: "Instagram", quarterId: quarter.id, postsPerWeek: 3, formats: ["Reel", "Carousel"] });
  await call(page, `quarters/${quarter.id}`, "POST", { action: "lay_out" });
  await call(page, `quarters/${quarter.id}`, "POST", { action: "review", kind: "weekly", index: 0 });
  await call(page, "team", "POST", { role: "analyst", capability: "explain_results" });
  for (let i = 0; i < 5; i++) { const p = await call(page, "posts", "POST", { content: `Batch cooking tip ${i + 1}: cook once, eat for three shifts.`, platform: i % 2 ? "LinkedIn" : "Instagram", scheduledAt: days(i + 1).toISOString() }); if (i < 3) { await call(page, `posts/${p.id}`, "POST", { action: "mark_published" }); await call(page, `posts/${p.id}`, "POST", { action: "metrics", likes: 20 + i * 5, comments: 4, reach: 400 }); } }
  await call(page, "director", "POST", { period: "weekly" });
  const report = await call(page, "reports", "POST", { type: "weekly" });

  const links = new Set<string>();
  const shots = process.env.SHOTS;
  const visit = async (path: string, suffix = "") => {
    at = path + suffix;
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { level: 1 }).first(), at).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 1) problems.push(`${at}: page is ${over}px too wide`);
    for (const h of await page.locator("a[href^='/']").evaluateAll((a) => a.map((x) => x.getAttribute("href")!))) links.add(h.split("#")[0]);
    if (shots) await page.screenshot({ path: `${shots}/${at.replace(/[^\w-]+/g, "_")}.jpg`, type: "jpeg", quality: 60, fullPage: true });
  };
  const app = [...APP, `/dashboard/reports/${report.id}`];
  for (const p of [...PUBLIC, ...app]) await visit(p);
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  for (const p of ["/", "/dashboard", "/dashboard/analytics", "/dashboard/calendar", "/dashboard/crm/partnerships"]) await visit(p, "-light");
  await page.setViewportSize({ width: 375, height: 812 });
  for (const p of [...PUBLIC, ...app]) await visit(p, "-mobile");

  at = "links";
  for (const href of links) { if (href.startsWith("/api/v1/me/export")) continue; const r = await page.request.get(href, { maxRedirects: 5 }); if (r.status() >= 400) problems.push(`dead link ${href}: ${r.status()}`); }
  for (const l of COURSES.flatMap((c) => c.lessons)) if (l.tool) { const r = await page.request.get(l.tool.href); if (!r.ok()) problems.push(`lesson ${l.id} links to ${l.tool.href}: ${r.status()}`); }
  expect(problems).toEqual([]);
});
