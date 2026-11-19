import test from "node:test";
import assert from "node:assert/strict";

const PLAN_LIMITS = {
  FREE: { captions: 5, ideas: 5, bio: 1, growth: 2, scheduler: 5, replies: 3 },
  PRO: { captions: Infinity, ideas: Infinity, bio: Infinity, growth: Infinity, scheduler: Infinity, replies: Infinity },
  AGENCY: { captions: Infinity, ideas: Infinity, bio: Infinity, growth: Infinity, scheduler: Infinity, replies: Infinity },
};

function canGenerate(plan: keyof typeof PLAN_LIMITS, feature: keyof typeof PLAN_LIMITS.FREE, currentUsage: number): boolean {
  const limit = PLAN_LIMITS[plan]?.[feature] ?? 0;
  return currentUsage < limit;
}

test("PLAN_LIMITS: FREE tier has expected finite limits for all creator tools", () => {
  assert.strictEqual(PLAN_LIMITS.FREE.captions, 5);
  assert.strictEqual(PLAN_LIMITS.FREE.ideas, 5);
  assert.strictEqual(PLAN_LIMITS.FREE.bio, 1);
  assert.strictEqual(PLAN_LIMITS.FREE.growth, 2);
  assert.strictEqual(PLAN_LIMITS.FREE.scheduler, 5);
  assert.strictEqual(PLAN_LIMITS.FREE.replies, 3);
});

test("PLAN_LIMITS: PRO and AGENCY tiers provide unlimited generations", () => {
  for (const plan of ["PRO", "AGENCY"] as const) {
    assert.strictEqual(PLAN_LIMITS[plan].captions, Infinity);
    assert.strictEqual(PLAN_LIMITS[plan].ideas, Infinity);
    assert.strictEqual(PLAN_LIMITS[plan].bio, Infinity);
    assert.strictEqual(PLAN_LIMITS[plan].growth, Infinity);
    assert.strictEqual(PLAN_LIMITS[plan].scheduler, Infinity);
    assert.strictEqual(PLAN_LIMITS[plan].replies, Infinity);
  }
});

test("canGenerate correctly enforces free quotas", () => {
  assert.strictEqual(canGenerate("FREE", "captions", 0), true);
  assert.strictEqual(canGenerate("FREE", "captions", 4), true);
  assert.strictEqual(canGenerate("FREE", "captions", 5), false);
  assert.strictEqual(canGenerate("FREE", "captions", 10), false);
});

test("canGenerate allows unlimited generations for Pro users", () => {
  assert.strictEqual(canGenerate("PRO", "captions", 100), true);
  assert.strictEqual(canGenerate("PRO", "growth", 1000), true);
  assert.strictEqual(canGenerate("AGENCY", "scheduler", 500), true);
});
