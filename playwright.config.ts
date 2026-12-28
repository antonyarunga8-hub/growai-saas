import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e", testMatch: "*.spec.ts", workers: 1, timeout: 90_000, retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // Locally, use the Edge that Windows ships with; CI installs Chromium.
  use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3100", channel: process.env.CI ? undefined : "msedge", trace: "retain-on-failure", timezoneId: "Africa/Nairobi" },
  webServer: { command: "npx tsx tests/e2e/stack.ts", url: "http://localhost:3100/api/health", timeout: 180_000, reuseExistingServer: !process.env.CI, stdout: "ignore" },
});
