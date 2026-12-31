import { readdirSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/health/route";
import { clientIp } from "@/lib/http";

afterEach(() => vi.unstubAllEnvs());
it("is ready only once the expected migration has been applied", async () => {
  const latest = readdirSync("prisma/migrations", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().at(-1)!;
  vi.stubEnv("LATEST_MIGRATION", latest);
  expect((await GET()).status).toBe(200);
  vi.stubEnv("LATEST_MIGRATION", "29991231000000_not_yet");
  const waiting = await GET();
  expect([waiting.status, await waiting.json()]).toEqual([503, { status: "migrating" }]);
});
it("reads the visitor's address from the header the host vouches for", () => {
  const req = new NextRequest("http://localhost/", { headers: { "x-forwarded-for": "6.6.6.6, 203.0.113.9, 10.0.0.4", "cf-connecting-ip": "203.0.113.9" } });
  expect(clientIp(req)).toBe("10.0.0.4");
  vi.stubEnv("CLIENT_IP_HEADER", "cf-connecting-ip");
  expect(clientIp(req)).toBe("203.0.113.9");
});
