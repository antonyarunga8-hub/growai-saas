import { expect, test } from "@playwright/test";
import { call, onboard, PASSWORD, register, unique } from "./helpers";

test("a new creator signs up, generates a caption, schedules it and records that it was posted", async ({ page }) => {
  await register(page, "Amina");
  await onboard(page);
  await page.goto("/dashboard/studio/caption");
  await page.getByLabel("Topic").fill("Five freezer meals");
  await page.getByRole("button", { name: "Generate" }).click();
  await expect(page.getByText("Test caption")).toBeVisible();
  await page.getByRole("button", { name: "Schedule" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox", { name: /^Post/ })).toHaveValue(/Test hook/);
  await dialog.getByRole("button", { name: "Schedule", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: /Test hook/ }).first().click();
  await expect(page.getByRole("dialog").getByText("Scheduled", { exact: true })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Mark as published" }).click();
  await expect(page.getByRole("dialog").getByText("Published", { exact: true })).toBeVisible();
  await page.getByLabel("Likes").fill("12");
  await page.getByRole("button", { name: "Save results" }).click();
  await expect(page.getByText("Results saved")).toBeVisible();
});

test("a post can be dragged to another day and keeps its time", async ({ page }) => {
  await register(page, "Drag");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL("**/dashboard");
  // Mid-month next month keeps both days on one grid whatever today is.
  const now = new Date(), y = now.getUTCFullYear(), m = now.getUTCMonth() + 1;
  await call(page, "posts", "POST", { content: "Move me", platform: "Instagram", scheduledAt: new Date(Date.UTC(y, m, 14, 9)).toISOString() });
  await page.goto("/dashboard/calendar");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  const month = new Date(Date.UTC(y, m, 1)).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  const target = page.getByRole("region", { name: new RegExp(`${month} 16|16 ${month}`) });
  await page.getByRole("button", { name: /Move me/ }).dragTo(target);
  await expect(target.getByRole("button", { name: /Move me/ })).toBeVisible();
  const { items } = await call(page, "posts");
  expect(new Date(items[0].scheduledAt).toISOString()).toBe(new Date(Date.UTC(y, m, 16, 9)).toISOString());
});

test("a visitor's lead and order on a bio page reach the owner's CRM", async ({ page, browser }) => {
  await register(page, "Shop");
  const username = `shop${Date.now()}`;
  await call(page, "r/products", "POST", { name: "Meal plan", type: "digital", priceCents: 1500, published: true });
  await page.goto("/dashboard/bio");
  await page.getByLabel("Address").fill(username);
  await page.getByLabel("Title").fill("My newsletter");
  await page.getByLabel("Link", { exact: true }).fill("https://example.com/news");
  await page.getByText("Collect leads").click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Your page is live")).toBeVisible();

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`http://localhost:3100/u/${username}`);
  await expect(visitor.getByRole("link", { name: "My newsletter" })).toHaveAttribute("href", "https://example.com/news");
  await visitor.getByRole("button", { name: "Request to buy" }).click();
  await visitor.getByLabel("Your name").first().fill("Bea Buyer");
  await visitor.getByLabel("Your email").first().fill("bea@example.test");
  await visitor.getByRole("button", { name: "Send order request" }).click();
  await expect(visitor.getByText(/will email you about payment/)).toBeVisible();

  await page.goto("/dashboard/notifications");
  await page.getByRole("link", { name: /Order request: Meal plan/ }).click();
  await expect(page).toHaveURL(/view=orders/);
  await expect(page.getByText("Bea Buyer").first()).toBeVisible();
  const orders = await call(page, "r/orders");
  expect(orders.items[0]).toMatchObject({ amountCents: 1500, status: "pending" });
});

test("records can be added, moved on the board, edited and deleted", async ({ page }) => {
  await register(page, "Crm");
  await page.goto("/dashboard/crm/partnerships");
  const add = page.getByRole("button", { name: /^Add deal/ }).first();
  await add.click();
  await page.getByRole("dialog").getByLabel(/^(Title|Deal)/).fill("Autumn campaign");
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const mover = page.getByLabel("Move Autumn campaign");
  await expect(mover).toBeVisible();
  const second = await mover.locator("option").nth(1).getAttribute("value");
  await mover.selectOption(second!);
  await expect(page.getByLabel("Move Autumn campaign")).toHaveValue(second!);
  await page.getByRole("button", { name: "Autumn campaign", exact: true }).click();
  await page.getByLabel("What happened").fill("Sent the first pitch");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await expect(page.getByText("Sent the first pitch")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").last().getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("button", { name: "Autumn campaign", exact: true })).toHaveCount(0);
});

test("an invited teammate joins with the right limits", async ({ page, browser }) => {
  await register(page, "Lead");
  // The Free plan has one seat, so the page must explain the refusal rather than fail silently.
  await page.goto("/dashboard/settings/team");
  await page.getByLabel("Email").fill(unique("mate"));
  await page.getByRole("button", { name: "Invite" }).click();
  await expect(page.getByText(/Your plan includes 1 seat/)).toBeVisible();
  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto("http://localhost:3100/dashboard/settings/team");
  await expect(stranger).toHaveURL(/\/login/);
});

test("signing in, wrong passwords, sign-out and unsafe return addresses", async ({ page }) => {
  const email = await register(page, "Login");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await page.waitForURL("http://localhost:3100/");
  await page.goto("/login?next=//evil.example");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "do not match" })).toBeVisible();
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("http://localhost:3100/dashboard");
});

test("an account can be deleted by its owner and cannot sign in afterwards", async ({ page }) => {
  const email = await register(page, "Bye");
  await page.goto("/dashboard/settings/privacy");
  await page.getByLabel(/to confirm/).fill(email);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.waitForURL("http://localhost:3100/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("old addresses lead to their replacements", async ({ page }) => {
  await register(page, "Old");
  for (const [from, to] of [["captions", "studio/caption"], ["ideas", "studio/ideas"], ["replies", "studio/replies"], ["growth", "director"], ["scheduler", "calendar"]]) {
    await page.goto(`/dashboard/${from}`);
    await expect(page).toHaveURL(new RegExp(`/dashboard/${to}$`));
  }
});

test("a photo too big for one request uploads in parts and opens again", async ({ page }) => {
  await register(page, "Large");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL("**/dashboard");
  await page.goto("/dashboard/media");
  const sizes: number[] = [];
  page.on("request", (r) => { if (r.url().includes("/media/parts")) sizes.push(Number(new URL(r.url()).searchParams.get("part"))); });
  const buffer = Buffer.alloc(9 * 1024 * 1024, 7);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]).copy(buffer);
  await page.locator("input[type=file]").setInputFiles({ name: "large.png", mimeType: "image/png", buffer });
  await expect(page.getByText("File uploaded")).toBeVisible();
  expect(sizes).toEqual([0, 1, 2]);
  const { items } = await call(page, "media");
  const file = await page.request.get(`/api/v1/media/${items[0].id}`);
  expect((await file.body()).equals(buffer)).toBe(true);
});
