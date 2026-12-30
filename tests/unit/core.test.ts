import { describe, expect, it } from "vitest";
import { decrypt, encrypt, hashPassword, sign, unsign, verifyPassword } from "@/lib/crypto";
import { isoDay, nextOccurrence, startOfWeek } from "@/lib/dates";
import { forecast } from "@/lib/forecast";
import { can } from "@/lib/permissions";
import { PLAN_LIMITS, withinLimit } from "@/lib/plans";
import { csvCell } from "@/lib/resources/engine";
import { resourceSchema } from "@/lib/resources/schema";
import { RESOURCES } from "@/lib/resources/definitions";
import { validatePost } from "@/lib/social/capabilities";
import { safeNext } from "@/lib/safe-next";
import { fill, matches } from "@/lib/automation/definitions";
import { finalizeOutput, TOOLS, toolInputSchema } from "@/lib/ai/tools";
import { costMicros } from "@/lib/ai/provider";
import { sniff } from "@/lib/storage";
import { httpUrl } from "@/lib/http";
import { topicWords } from "@/lib/competitors";
import { onAccent } from "@/lib/bio-themes";
import { COURSES } from "@/lib/academy";
import { z } from "zod";

describe("crypto", () => {
  it("encrypts with a bound context", () => {
    const c = encrypt("token", "ws1:X:1");
    expect(decrypt(c, "ws1:X:1")).toBe("token");
    expect(() => decrypt(c, "ws2:X:1")).toThrow();
  });
  it("verifies passwords and rejects everything else", async () => {
    const h = await hashPassword("correct horse");
    expect(await verifyPassword("correct horse", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
    expect(await verifyPassword("anything", null)).toBe(false);
  });
  it("rejects tampered and expired state", () => {
    const s = sign({ uid: "a" }, 60);
    expect(unsign<{ uid: string }>(s)?.uid).toBe("a");
    expect(unsign(`x${s}`)).toBeNull();
    expect(unsign(sign({ uid: "a" }, -1))).toBeNull();
    expect(unsign("rubbish")).toBeNull();
  });
});
describe("dates", () => {
  it("keeps local time across daylight saving", () => {
    expect(nextOccurrence(new Date("2026-03-07T14:00:00Z"), "daily", "America/New_York").toISOString()).toBe("2026-03-08T13:00:00.000Z");
    expect(nextOccurrence(new Date("2026-10-31T13:00:00Z"), "daily", "America/New_York").toISOString()).toBe("2026-11-01T14:00:00.000Z");
  });
  it("clamps month ends without drifting", () => {
    const feb = nextOccurrence(new Date("2027-01-31T09:00:00Z"), "monthly", "UTC", 31);
    expect(isoDay(feb)).toBe("2027-02-28");
    expect(isoDay(nextOccurrence(feb, "monthly", "UTC", 31))).toBe("2027-03-31");
  });
  it("starts weeks on Monday", () => expect(isoDay(startOfWeek(new Date("2026-12-27T12:00:00Z")))).toBe("2026-12-21"));
});
describe("forecast", () => {
  const days = Array.from({ length: 30 }, (_, i) => i);
  it("projects a real trend with a range", () => {
    const f = forecast(days.map((day) => ({ day, value: 1000 + day * 10 + (day % 3) })))!;
    expect(f.predicted).toBeGreaterThan(1550);
    expect(f.low).toBeLessThanOrEqual(f.predicted);
    expect(f.backtestErrorPct).toBeLessThan(f.naiveErrorPct);
  });
  it("declines when there is too little data or no trend", () => {
    expect(forecast(days.slice(0, 10).map((day) => ({ day, value: day })))).toBeNull();
    expect(forecast(days.map((day) => ({ day, value: 1000 })))).toBeNull();
  });
});
describe("permissions and plans", () => {
  it("separates roles", () => {
    expect(can("CLIENT", "review")).toBe(true);
    expect(can("CLIENT", "read")).toBe(false);
    expect(can("VIEWER", "write")).toBe(false);
    expect(can("EDITOR", "manage")).toBe(false);
    expect(can("ADMIN", "owner")).toBe(false);
  });
  it("enforces finite limits and treats null as unlimited", () => {
    expect(withinLimit(5, 4)).toBe(true);
    expect(withinLimit(5, 5)).toBe(false);
    expect(withinLimit(null, 1e9)).toBe(true);
    expect(PLAN_LIMITS.FREE.scheduledPosts).not.toBeNull();
  });
});
describe("input safety", () => {
  it("allows only web links", () => {
    expect(httpUrl.safeParse("https://a.example/x").success).toBe(true);
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "ftp://a", "nope"]) expect(httpUrl.safeParse(bad).success).toBe(false);
  });
  it("neutralises spreadsheet formulas but not numbers", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
  });
  it("rejects unknown and read-only resource fields", () => {
    const s = resourceSchema(RESOURCES.contacts, "create");
    expect(s.safeParse({ name: "A" }).success).toBe(true);
    expect(s.safeParse({ name: "A", workspaceId: "other" }).success).toBe(false);
    expect(resourceSchema(RESOURCES.content, "update").safeParse({ status: "approved" }).success).toBe(false);
  });
  it("identifies files by their bytes", () => {
    expect(sniff(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
    expect(sniff(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
  });
});
describe("social validation", () => {
  const p = { platform: "X" as const, content: "hi", mode: "auto" };
  it("applies platform limits", () => {
    expect(validatePost(p)).toEqual([]);
    expect(validatePost({ ...p, content: "a".repeat(281) })).toHaveLength(1);
    expect(validatePost({ ...p, content: `${"a".repeat(250)} https://example.com/${"b".repeat(200)}` })).toEqual([]);
    expect(validatePost({ platform: "Instagram", content: "x", mode: "auto" }).length).toBeGreaterThan(0);
    expect(validatePost({ platform: "TikTok", content: "x", mode: "auto" }).length).toBeGreaterThan(0);
    expect(validatePost({ platform: "TikTok", content: "x", mode: "reminder" })).toEqual([]);
    const video = { content: "x", mode: "auto", mediaUrl: "https://app.test/m/key.mp4" };
    for (const platform of ["Instagram", "Facebook", "Threads"] as const) expect(validatePost({ ...video, platform })).toEqual([]);
    for (const platform of ["LinkedIn", "X", "YouTube", "TikTok", "Reddit"] as const) expect(validatePost({ ...video, platform, title: "t" }).join()).toContain("video posts cannot be published automatically");
  });
});
describe("automation", () => {
  it("matches and fills", () => {
    expect(matches([{ field: "value", op: "greater_than", value: "100" }], { value: 150 })).toBe(true);
    expect(matches([{ field: "source", op: "contains", value: "bio" }], { source: "Campaign" })).toBe(false);
    expect(fill("Hi {{name}} {{missing}}!", { name: "Ada" })).toBe("Hi Ada !");
  });
});
describe("AI tools", () => {
  it("produce schemas OpenAI strict mode accepts", () => {
    const walk = (n: Record<string, unknown>) => {
      if (n.type === "object") { expect(n.additionalProperties).toBe(false); expect([...(n.required as string[])].sort()).toEqual(Object.keys(n.properties as object).sort()); }
      for (const v of Object.values(n)) if (v && typeof v === "object") walk(v as Record<string, unknown>);
    };
    for (const t of TOOLS) walk(z.toJSONSchema(t.schema) as Record<string, unknown>);
  });
  it("validate input", () => {
    const s = toolInputSchema(TOOLS.find((t) => t.key === "caption")!);
    expect(s.safeParse({ topic: "x", tone: "" }).success).toBe(true);
    expect(s.safeParse({ topic: "" }).success).toBe(false);
  });
  it("compute the overall score rather than trusting the model", () => expect(finalizeOutput("score", { criteria: [{ score: 5 }, { score: 8 }] }).overall).toBe(65));
  it("price known models only", () => { expect(costMicros("gpt-4o-2024-08-06", 1000, 1000)).toBe(12500); expect(costMicros("mystery", 1, 1)).toBeNull(); });
});
it("extracts topic words", () => expect(topicWords("How to Meal Prep for the Week 2026")).toEqual(["meal", "prep", "week"]));
it("picks readable text on accents", () => { expect(onAccent("#ffff00")).toBe("#000000"); expect(onAccent("#4c1d95")).toBe("#ffffff"); });
it("gives lessons unique ids", () => { const ids = COURSES.flatMap((c) => c.lessons.map((l) => l.id)); expect(new Set(ids).size).toBe(ids.length); });

describe("where sign-in leads", () => {
  it("is always a path on this site", () => {
    for (const ok of ["/dashboard/crm?view=leads#top", "/invite?token=a/b"]) expect(safeNext(ok)).toBe(ok);
    for (const bad of [null, "", "https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "/\n/evil.test", "/\r\\evil.test", "/.//evil.test", "/a/..//evil.test", "javascript:alert(1)"]) expect(safeNext(bad), JSON.stringify(bad)).toBe("/dashboard");
  });
});
