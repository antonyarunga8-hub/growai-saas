import { prisma } from "./prisma";
import { ApiError } from "./errors";

/** Fixed-window counter in Postgres, so limits hold across every server instance. */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const window = Math.floor(Date.now() / (windowSeconds * 1000));
  const expires = new Date((window + 1) * windowSeconds * 1000);
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "expiresAt") VALUES (${`${key}:${window}`}, 1, ${expires})
    ON CONFLICT ("key") DO UPDATE SET "count" = "RateLimit"."count" + 1 RETURNING "count"`;
  if (row.count > limit) throw new ApiError(429, "Too many requests. Please wait a moment and try again.", "rate_limited");
}
