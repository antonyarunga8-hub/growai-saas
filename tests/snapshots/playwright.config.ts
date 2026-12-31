import { defineConfig, devices } from "@playwright/test";
import { E2E_ORIGIN } from "../env";
// The server is already running: scripts/snapshots.sh starts it.
export default defineConfig({ testDir: ".", testMatch: "*.spec.ts", workers: 1, retries: 0, expect: { timeout: 20_000 }, reporter: [["github"], ["list"]], use: { ...devices["Desktop Chrome"], baseURL: E2E_ORIGIN, channel: process.env.CI ? undefined : "msedge" } });
