import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { E2E_ORIGIN } from "../env";

/** Photographs the running production build for docs/system-snapshots. Run through scripts/snapshots.sh. */
const OUT = "docs/system-snapshots";
const { full, empty, staff, ids } = JSON.parse(readFileSync("snapshot-accounts.json", "utf8"));
const SIZES = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } };
type Size = keyof typeof SIZES;
const entries: object[] = [];

async function enter(page: Page, a: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(a.email);
  await page.getByLabel("Password").fill(a.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
}
async function shoot(page: Page, folder: string, name: string, path: string, about: string, sizes: Size[] = ["desktop"], prepare?: () => Promise<unknown>) {
  for (const size of sizes) {
    await page.setViewportSize(SIZES[size]);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    // Not by role: an open panel hides the page behind it from assistive technology.
    await expect(page.locator("h1").first()).toBeVisible();
    await prepare?.();
    await page.waitForTimeout(400);
    const file = `${folder}/${name}-${size}.jpg`;
    mkdirSync(`${OUT}/${folder}`, { recursive: true });
    await page.screenshot({ path: `${OUT}/${file}`, type: "jpeg", quality: 82 });
    entries.push({ file, about, screen: path.replace(/[a-z0-9]{25}/g, ":id"), size: `${SIZES[size].width} × ${SIZES[size].height}`, device: `Chromium, ${size}`, date: new Date().toISOString().slice(0, 10) });
  }
}
test("web pictures", async ({ browser }) => {
  test.setTimeout(900_000);
  const page = await browser.newPage({ baseURL: E2E_ORIGIN, colorScheme: "dark" });
  const all: Size[] = ["desktop", "tablet", "mobile"];
  await shoot(page, "01-platform-overview", "landing", "/", "Public home page", all);
  await shoot(page, "01-platform-overview", "pricing", "/pricing", "Plans");
  await shoot(page, "11-admin-security", "sign-in", "/login", "Sign-in", ["desktop", "mobile"]);
  await shoot(page, "11-admin-security", "register", "/register", "Creating an account");
  await shoot(page, "11-admin-security", "password-recovery", "/forgot", "Asking for a new password");
  await enter(page, empty);
  await shoot(page, "01-platform-overview", "onboarding", "/onboarding", "Setting up a workspace", ["desktop", "mobile"]);
  await shoot(page, "02-dashboard", "empty", "/dashboard", "A new workspace: real zeros and an offer of the first tour");
  await shoot(page, "03-marketing-team", "empty-history", "/dashboard/team?tab=history", "No assignments yet");
  await shoot(page, "04-content-calendar", "empty-plan", "/dashboard/plan", "No plan yet");
  await shoot(page, "05-campaigns", "empty", "/dashboard/crm/campaigns", "No campaigns yet");
  await shoot(page, "06-crm", "empty", "/dashboard/crm/creator", "No contacts yet");
  await shoot(page, "07-cms", "empty-media", "/dashboard/media", "No files yet");
  await shoot(page, "09-analytics", "empty", "/dashboard/analytics", "Nothing measured yet: dashes, not estimates");
  await page.context().clearCookies();
  await enter(page, full);
  await shoot(page, "02-dashboard", "home", "/dashboard", "Home with example records", all);
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  await shoot(page, "02-dashboard", "home-light", "/dashboard", "Home in the light theme");
  await page.evaluate(() => localStorage.removeItem("theme"));
  await shoot(page, "02-dashboard", "menu", "/dashboard", "The menu on a small screen", ["mobile"], () => page.getByRole("button", { name: "Open menu" }).click());
  await page.goto("/dashboard");
  await shoot(page, "02-dashboard", "tour", "/dashboard/help", "Guided tours and progress");
  await shoot(page, "02-dashboard", "tour-step", "/dashboard/help", "A tour on the real screen it describes", ["desktop"], async () => { await page.getByRole("button", { name: "Start: Plan 90 days of marketing" }).click(); await page.waitForURL("**/dashboard/plan"); await page.waitForLoadState("networkidle"); });
  await page.getByRole("button", { name: "Close the tour" }).click();
  await shoot(page, "03-marketing-team", "roles", "/dashboard/team", "The eleven roles and what each may propose", all);
  await shoot(page, "03-marketing-team", "approval", `/dashboard/team?tab=history&task=${ids.task}`, "Proposals waiting for a person. Text from the test stand-in for the AI provider", ["desktop", "mobile"]);
  await shoot(page, "03-marketing-team", "settings", "/dashboard/team?tab=settings", "Switching roles off and limiting what they do alone");
  await shoot(page, "03-marketing-team", "director", "/dashboard/director", "The marketing director before its first plan");
  await shoot(page, "03-marketing-team", "caption-tool", "/dashboard/studio/caption", "Writing a caption: what the AI is asked for");
  await shoot(page, "04-content-calendar", "plan-month", `/dashboard/plan?plan=${ids.quarter}`, "A month of the 90-day plan", all);
  await shoot(page, "04-content-calendar", "plan-weeks", `/dashboard/plan?plan=${ids.quarter}`, "All thirteen weeks", ["desktop"], () => page.getByRole("button", { name: "All weeks" }).click());
  await shoot(page, "04-content-calendar", "brief", `/dashboard/plan?plan=${ids.quarter}&brief=${ids.brief}`, "A brief with its real draft and scheduled post", ["desktop", "mobile"]);
  await shoot(page, "04-content-calendar", "strategy", "/dashboard/plan?tab=strategy", "Pillars and channels");
  await shoot(page, "04-content-calendar", "review", "/dashboard/plan?tab=reviews", "A weekly review measured from records");
  await shoot(page, "04-content-calendar", "calendar", "/dashboard/calendar", "Publishing calendar", all);
  await shoot(page, "05-campaigns", "list", "/dashboard/crm/campaigns", "Campaigns", ["desktop", "mobile"]);
  await shoot(page, "05-campaigns", "detail", `/dashboard/crm/campaigns?id=${ids.campaign}`, "One campaign with its history");
  await shoot(page, "05-campaigns", "create", "/dashboard/crm/campaigns", "Creating a campaign", ["desktop"], () => page.getByRole("button", { name: "Add campaign" }).first().click());
  await shoot(page, "05-campaigns", "budget", "/dashboard/plan?tab=targets", "Budget and objectives");
  await shoot(page, "06-crm", "overview", "/dashboard/crm", "CRM overview", all);
  await shoot(page, "06-crm", "contacts", "/dashboard/crm/creator", "Contacts", ["desktop", "mobile"]);
  await shoot(page, "06-crm", "contact", `/dashboard/crm/creator?id=${ids.contact}`, "A contact with its history");
  await shoot(page, "06-crm", "tasks", "/dashboard/crm/campaigns?view=tasks", "Tasks that belong to campaigns");
  await shoot(page, "06-crm", "pipeline", "/dashboard/crm/partnerships", "Partnership pipeline");
  await shoot(page, "06-crm", "influencers", "/dashboard/crm/influencers", "Influencers");
  await shoot(page, "07-cms", "content", "/dashboard/cms/content", "Content library", ["desktop", "mobile"]);
  await shoot(page, "07-cms", "review", `/dashboard/cms/content?id=${ids.content}`, "Content waiting for approval, with its versions");
  await shoot(page, "07-cms", "editor", "/dashboard/cms/content", "Writing a piece of content", ["desktop"], () => page.getByRole("button", { name: "Add content" }).first().click());
  await shoot(page, "07-cms", "media", "/dashboard/media", "Media library with two GrowAI brand files");
  await shoot(page, "07-cms", "templates", "/dashboard/cms/templates", "Templates");
  await shoot(page, "07-cms", "knowledge", "/dashboard/cms/knowledge", "Knowledge documents");
  await shoot(page, "07-cms", "studio", "/dashboard/studio", "Studio", ["desktop", "mobile"]);
  await shoot(page, "08-automation", "list", "/dashboard/automations", "Automations and ready-made ones", ["desktop", "mobile"]);
  await shoot(page, "08-automation", "history", "/dashboard/automations", "A run that really happened: a visitor's form started it", ["desktop"], () => page.getByRole("table", { name: "Recent runs" }).evaluate((e) => e.scrollIntoView({ block: "end" })));
  await shoot(page, "08-automation", "editor", "/dashboard/automations", "Building an automation", ["desktop"], () => page.getByRole("button", { name: "New automation" }).click());
  await shoot(page, "08-automation", "webhooks", "/dashboard/settings/webhooks", "Webhooks");
  await shoot(page, "08-automation", "accounts", "/dashboard/social", "Social accounts. None is set up on the test server, and the page says so");
  await shoot(page, "09-analytics", "overview", "/dashboard/analytics", "Analytics from example figures typed in by hand", all);
  await shoot(page, "09-analytics", "reports", "/dashboard/reports", "Reports");
  await shoot(page, "09-analytics", "report", `/dashboard/reports/${ids.report}`, "A weekly report");
  await shoot(page, "11-admin-security", "two-step", "/dashboard/settings/security", "Two-step sign-in");
  await shoot(page, "11-admin-security", "notifications", "/dashboard/settings/notifications", "Choosing notifications, with alerts in this browser");
  await shoot(page, "11-admin-security", "activity", "/dashboard/settings/activity", "Workspace activity log");
  await shoot(page, "11-admin-security", "team", "/dashboard/settings/team", "Team members and roles");
  await shoot(page, "11-admin-security", "privacy", "/dashboard/settings/privacy", "Data download and account deletion");
  await page.context().clearCookies();
  await enter(page, staff);
  await shoot(page, "11-admin-security", "admin-overview", "/dashboard/admin/overview", "Admin console on the test server");
  await shoot(page, "11-admin-security", "admin-operations", "/dashboard/admin/operations", "Switches, announcements and failed jobs");
  writeFileSync("snapshot-web.json", JSON.stringify(entries));
});
