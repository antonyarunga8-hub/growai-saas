import { beforeAll } from "vitest";
import { TEST_DB } from "./env";

// No test may reach the network; each one that needs an answer supplies it.
globalThis.fetch = async (url) => { throw new Error(`Unmocked request to ${url instanceof Request ? url.url : url}`); };

// Set before any module reads them. None of these are real credentials.
Object.assign(process.env, {
  DATABASE_URL: TEST_DB, DIRECT_URL: TEST_DB, NEXTAUTH_SECRET: "test-secret", NEXTAUTH_URL: "http://localhost:3000", NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"), CRON_SECRET: "cron-test", STORAGE_DIR: ".data/test-storage",
  STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_test", STRIPE_PRO_PRICE_ID: "price_pro", STRIPE_AGENCY_PRICE_ID: "price_agency",
  LINKEDIN_CLIENT_ID: "li", LINKEDIN_CLIENT_SECRET: "li-secret", META_APP_ID: "meta", META_APP_SECRET: "meta-secret", X_CLIENT_ID: "x", X_CLIENT_SECRET: "x-secret",
});

// Every handler is called on the same test address, so limits reached in one file would spill into the next.
beforeAll(async () => {
  const { prisma } = await import("@/lib/prisma");
  await prisma.rateLimit.deleteMany();
});
