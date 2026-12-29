import { expect, type Page } from "@playwright/test";
import { E2E_ORIGIN } from "../env";
export const PASSWORD = "correct-horse-battery";
export const unique = (name: string) => `${name}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.test`;
export async function register(page: Page, name: string, email = unique(name.toLowerCase())) {
  // Each person arrives from their own address, as behind the host's proxy. Sign-up allows ten accounts an hour from one address.
  await page.setExtraHTTPHeaders({ "X-Forwarded-For": `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}` });
  await page.goto("/register");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/onboarding");
  return email;
}
export async function onboard(page: Page) {
  await page.getByLabel("Your niche").fill("Meal prep for night-shift nurses");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Instagram", { exact: true }).click();
  await page.getByText("LinkedIn", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Brand voice").fill("Warm, practical, no jargon");
  await page.getByRole("button", { name: "Open my dashboard" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Hello/ })).toBeVisible();
}
/** Calls the API with the page's own session, for arranging data. */
export const call = (page: Page, path: string, method = "GET", data?: unknown) => page.request.fetch(`/api/v1/${path}`, { method, data, headers: { Origin: E2E_ORIGIN } }).then(async (r) => { expect(r.ok(), `${method} ${path}: ${r.status()} ${await r.text()}`).toBe(true); return r.json(); });
