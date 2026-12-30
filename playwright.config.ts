import { defineConfig, devices } from "@playwright/test";
import { E2E_ORIGIN } from "./tests/env";

export default defineConfig({
  testDir: "tests/e2e", testMatch: "*.spec.ts", workers: 1, timeout: 90_000, retries: 0,
  reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  // Locally, use the Edge that Windows ships with; CI uses the full Chromium, because the default headless shell denies notifications.
  use: { ...devices["Desktop Chrome"], baseURL: E2E_ORIGIN, channel: process.env.CI ? "chromium" : "msedge", trace: "retain-on-failure", timezoneId: "Africa/Nairobi" },
  // Never reuse a running server: it could be another project on the same port.
  webServer: { command: "npx tsx tests/e2e/stack.ts", url: `${E2E_ORIGIN}/api/health`, timeout: 180_000, reuseExistingServer: false, stdout: "ignore" },
});
