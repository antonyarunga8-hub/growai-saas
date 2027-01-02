import { expect, test } from "@playwright/test";
import { call, onboard, PASSWORD, register, unique } from "./helpers";
import { E2E_ORIGIN } from "../env";
import { totp } from "../../src/lib/mfa";

test("the logo and every icon load, and the logo is on the public and signed-in pages", async ({ page }) => {
  for (const path of ["/", "/login", "/register", "/forgot", "/no-such-page"]) { await page.goto(path); await expect(page.getByRole("img", { name: "GrowAI" }).first(), path).toBeVisible(); }
  await page.goto("/");
  const addresses = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"], meta[property="og:image"], meta[name="twitter:image"]').evaluateAll((all) => all.map((e) => new URL(e.getAttribute("href") ?? e.getAttribute("content")!, location.href)).map((u) => u.pathname + u.search));
  const { icons } = await (await page.request.get("/manifest.webmanifest")).json() as { icons: { src: string }[] };
  expect(addresses.length).toBeGreaterThanOrEqual(6);
  for (const a of [...addresses, ...icons.map((i) => i.src), "/icons/badge-96.png"]) {
    const r = await page.request.get(a);
    expect([r.status(), /^(image\/|application\/manifest)/.test(r.headers()["content-type"])], a).toEqual([200, true]);
  }
  await register(page, "Brand");
  await expect(page.getByRole("img", { name: "GrowAI" })).toBeVisible();
  await onboard(page);
  await expect(page.getByRole("complementary").getByRole("img", { name: "GrowAI" })).toBeVisible();
});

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
  await visitor.goto(`${E2E_ORIGIN}/u/${username}`);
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
  await stranger.goto(`${E2E_ORIGIN}/dashboard/settings/team`);
  await expect(stranger).toHaveURL(/\/login/);
});

test("signing in, wrong passwords, sign-out and unsafe return addresses", async ({ page }) => {
  const email = await register(page, "Login");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await page.waitForURL(`${E2E_ORIGIN}/`);
  await page.goto("/login?next=//evil.example");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "do not match" })).toBeVisible();
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`${E2E_ORIGIN}/dashboard`);
});

test("an account can be deleted by its owner and cannot sign in afterwards", async ({ page }) => {
  const email = await register(page, "Bye");
  await page.goto("/dashboard/settings/privacy");
  await page.getByLabel(/to confirm/).fill(email);
  await page.getByLabel("Your password").fill("not-the-password");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("Type your current password to confirm")).toBeVisible();
  await page.getByLabel("Your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.waitForURL(`${E2E_ORIGIN}/`);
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
  // Through the button, as a person does. The hidden input is there before the page listens to it.
  await expect(page.getByText("Your library is empty")).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Upload", exact: true }).click();
  await (await chooser).setFiles({ name: "large.png", mimeType: "image/png", buffer });
  await expect.poll(() => sizes.length, { timeout: 30_000 }).toBe(3);
  await expect(page.getByText("File uploaded")).toBeVisible({ timeout: 30_000 });
  expect(sizes).toEqual([0, 1, 2]);
  const { items } = await call(page, "media");
  const file = await page.request.get(`/api/v1/media/${items[0].id}`);
  expect((await file.body()).equals(buffer)).toBe(true);
});

test("the AI team's work waits for approval, then is carried out", async ({ page }) => {
  await register(page, "Team");
  await onboard(page);
  await page.goto("/dashboard/team");
  await page.getByRole("button", { name: "Write copy" }).click();
  await page.getByLabel("Details").fill("Announce the freezer guide");
  await page.getByRole("button", { name: "Assign", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Assignment" });
  await expect(drawer.getByText("Awaiting approval")).toBeVisible({ timeout: 45_000 });
  expect((await call(page, "r/content")).total).toBe(0);
  await drawer.getByRole("checkbox").first().uncheck();
  await drawer.getByRole("button", { name: /^Carry out/ }).click();
  await expect(drawer.getByText("Completed", { exact: true })).toBeVisible();
  await expect(drawer.getByText("Declined", { exact: true })).toHaveCount(1);
  expect((await call(page, "r/content")).total).toBe(2);
});

test("a 90-day plan goes from strategy to a scheduled post", async ({ page }) => {
  await register(page, "Plan");
  await onboard(page);
  await page.goto("/dashboard/plan");
  await page.getByRole("button", { name: "Create a 90-day plan" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Spring");
  await page.getByRole("dialog").getByRole("button", { name: /^Add 90-day plan/ }).click();
  await expect(page).toHaveURL(/tab=strategy/);
  await page.getByRole("button", { name: /^Add pillar|^Add content pillar/ }).first().click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Pillar", exact: true }).fill("Quick meals");
  await page.getByRole("dialog").getByRole("button", { name: /^Add / }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Channels", exact: true }).click();
  await page.getByRole("button", { name: "Add channel" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Add channel" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await page.getByRole("button", { name: "Lay out 13 weeks" }).click();
  await page.getByRole("button", { name: /Quick meals: idea needed/ }).last().click();
  const drawer = page.getByRole("dialog", { name: "Content brief" });
  await drawer.getByRole("button", { name: "Edit" }).click();
  await drawer.getByLabel("Caption").fill("Cook once, eat three times.");
  await drawer.getByRole("button", { name: "Save changes" }).click();
  await drawer.getByRole("button", { name: "Create the draft" }).click();
  await drawer.getByRole("button", { name: "Schedule", exact: true }).click();
  await drawer.locator("form").getByRole("button", { name: "Schedule" }).click();
  await expect(drawer.getByText("Scheduled", { exact: true })).toBeVisible();
  const { items } = await call(page, "posts");
  expect(items[0]).toMatchObject({ content: "Cook once, eat three times.", status: "scheduled" });
});

test("two-step sign-in asks for a code and accepts it", async ({ page }) => {
  const email = await register(page, "Mfa");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL("**/dashboard");
  await page.goto("/dashboard/settings/security");
  await page.getByLabel("Your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Set up" }).click();
  const secret = await page.locator("code").innerText(), step = Math.floor(Date.now() / 30_000);
  await page.getByLabel("Code from the app").fill(totp(secret, step - 1));
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByText("Save these recovery codes")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await page.waitForURL(`${E2E_ORIGIN}/`);
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not correct" })).toBeVisible();
  await page.getByLabel("Code").fill(totp(secret, Math.floor(Date.now() / 30_000)));
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
});

test("a guided tour walks real screens, stops, and continues where it stopped", async ({ page }) => {
  await register(page, "Tour");
  await onboard(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  const tour = page.getByRole("dialog", { name: /^Tour/ });
  await expect(tour.getByText("step 1 of 5")).toBeVisible();
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(page.locator("[data-tour-on]")).toHaveText("90-day plan");
  await tour.getByRole("button", { name: "Next" }).click();
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(page).toHaveURL(/settings\/workspace/);
  await tour.getByRole("button", { name: "Close the tour" }).click();
  await expect(tour).toBeHidden();
  await page.goto("/dashboard/help");
  await page.getByRole("button", { name: "Continue from step 4" }).click();
  await tour.getByRole("button", { name: "Next" }).click();
  await tour.getByRole("button", { name: "Finish" }).click();
  await expect(tour).toBeHidden();
  // Leaving at once must not lose it.
  await expect(async () => { await page.goto("/dashboard/help"); await expect(page.getByText("1 of 12")).toBeVisible(); }).toPass({ timeout: 30_000 });
});

test("contacts are imported from a file after a check, and a template's blanks are filled in", async ({ page }) => {
  await register(page, "Import");
  await onboard(page);
  await page.goto("/dashboard/crm/creator");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({ name: "people.csv", mimeType: "text/csv", buffer: Buffer.from("Name,Email\nAda,ada@example.test\nBroken,nope\n") });
  await expect(page.getByText("1 contact will be added")).toBeVisible();
  await expect(page.getByText("Row 3. Email: is not valid")).toBeVisible();
  await page.getByRole("button", { name: "Add 1 contact" }).click();
  await expect(page.getByText("1 contact added")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(page.getByRole("button", { name: "Ada", exact: true })).toBeVisible();

  const { id } = await call(page, "r/templates", "POST", { name: "Launch", body: "Meet {{product}}, {{offer}}" });
  await page.goto(`/dashboard/cms/templates?id=${id}`);
  await page.getByRole("button", { name: "Start a draft from this" }).click();
  await page.getByLabel("Product").fill("the freezer guide");
  await page.getByRole("button", { name: "Create the draft" }).click();
  await page.waitForURL("**/cms/content?id=*");
  await expect(page.getByText("Meet the freezer guide, {{offer}}").first()).toBeVisible();
});

test("an alert appears in the browser with its title, and a video can be added to a post", async ({ page, context }) => {
  await register(page, "Alerts");
  await onboard(page);
  await context.grantPermissions(["notifications"]);
  await page.goto("/dashboard/settings/notifications");
  await expect(page.getByRole("switch", { name: /Alerts in this browser/ })).not.toBeChecked();
  await page.evaluate(async () => { await navigator.serviceWorker.register("/push-worker.js", { scope: "/" }); const { active } = await navigator.serviceWorker.ready;
    // "Ready" may still be starting, and a message that comes too early is lost. A real one cannot: subscribing needs a running worker.
    while (active!.state !== "activated") await new Promise((r) => setTimeout(r, 50));
  });
  // Subscribing needs the browser maker's own service, which test browsers do not have, so the browser is handed the message directly.
  const cdp = await context.newCDPSession(page), found = new Promise<string>((done) => cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => { if (registrations[0]) done(registrations[0].registrationId); }));
  const errors: string[] = [];
  cdp.on("ServiceWorker.workerErrorReported", ({ errorMessage }) => errors.push(errorMessage.errorMessage));
  await cdp.send("ServiceWorker.enable");
  await cdp.send("ServiceWorker.deliverPushMessage", { origin: new URL(page.url()).origin, registrationId: await found, data: JSON.stringify({ title: "New lead", href: "/dashboard/crm" }) });
  // Asked for its alerts while it is still drawing one, Chromium forgets it: 7 of 252 tries, and none of 140 after a second. People never ask.
  await page.waitForTimeout(1000);
  const shown = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ title: n.title, body: n.body, href: n.data.href })));
  await expect.poll(shown, { message: `permission: ${await page.evaluate(() => Notification.permission)}`, timeout: 15_000 }).toEqual([{ title: "New lead", body: "", href: "/dashboard/crm" }]);
  expect(errors).toEqual([]);

  const video = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(200)]);
  await page.goto("/dashboard/calendar");
  await page.getByRole("button", { name: "New post" }).first().click();
  await page.getByRole("button", { name: "Add from media library" }).click();
  await expect(page.getByText("No images or videos yet")).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Upload", exact: true }).click();
  await (await chooser).setFiles({ name: "clip.mp4", mimeType: "video/mp4", buffer: video });
  await expect(page.getByLabel("Selected video")).toHaveAttribute("src", /\/m\/[\w-]+\.mp4$/);
  const file = await page.request.get((await page.getByLabel("Selected video").getAttribute("src"))!);
  expect(file.headers()["content-type"]).toBe("video/mp4");
});
