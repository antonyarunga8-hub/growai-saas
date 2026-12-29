import { describe, expect, it } from "vitest";
import { checkEnv, databaseUrl } from "@/lib/env";

const good = {
  DATABASE_URL: "postgresql://app:hunter2@ep-x-pooler.db.test/growai", DIRECT_URL: "postgresql://app:hunter2@ep-x.db.test/growai",
  NEXTAUTH_URL: "https://app.test", NEXT_PUBLIC_APP_URL: "https://app.test", NEXTAUTH_SECRET: "s", ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
};
const errors = (extra: Record<string, string | undefined>, complete = true) => checkEnv({ ...good, ...extra }, { complete }).errors;

describe("settings check", () => {
  it("accepts a complete setup, and a build with nothing set", () => {
    expect(errors({})).toEqual([]);
    expect(checkEnv({}, { complete: false })).toEqual({ errors: [], warnings: [] });
  });
  it("names what is missing or malformed without showing values", () => {
    expect(errors({ ENCRYPTION_KEY: undefined })).toEqual(["ENCRYPTION_KEY is not set"]);
    for (const bad of ["your app url", "app.test", "https://app.test/login", "http://app.test"]) {
      const found = errors({ NEXTAUTH_URL: bad }, false).join();
      expect(found).toContain("NEXTAUTH_URL");
      expect(found).not.toContain(bad);
    }
    expect(errors({ NEXTAUTH_URL: "https://other.test" }).join()).toContain("same address");
    expect(errors({ DATABASE_URL: "secret-value", ENCRYPTION_KEY: "short" }).join()).not.toMatch(/secret-value|short/);
    expect(errors({ S3_BUCKET: "b" }).join()).toContain("S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY missing");
  });
  it("keeps previews off the production database", () => {
    const preview = { VERCEL_ENV: "preview" };
    expect(databaseUrl({ ...good, ...preview })).toBeUndefined();
    expect(errors(preview).join()).toContain("PREVIEW_DATABASE_URL is not set");
    expect(errors({ ...preview, PREVIEW_DATABASE_URL: good.DIRECT_URL }).join()).toContain("is the production database");
    const own = "postgresql://app:x@ep-y.db.test/growai";
    expect(errors({ ...preview, PREVIEW_DATABASE_URL: own })).toEqual([]);
    expect(databaseUrl({ ...good, ...preview, PREVIEW_DATABASE_URL: own })).toBe(own);
    expect(databaseUrl({ ...good, VERCEL_ENV: "production", PREVIEW_DATABASE_URL: own })).toBe(good.DATABASE_URL);
  });
});
